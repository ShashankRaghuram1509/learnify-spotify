package com.learnify.enrollment.service;

import com.learnify.common.client.CourseClient;
import com.learnify.common.client.CourseSummary;
import com.learnify.common.client.EnrollmentClient.CourseAccessStatus;
import com.learnify.common.client.PaymentClient;
import com.learnify.common.client.TeachingStudent;
import com.learnify.common.client.UserClient;
import com.learnify.common.events.PaymentCompletedEvent;
import com.learnify.common.events.PaymentRefundedEvent;
import com.learnify.common.events.SubmissionGradedEvent;
import com.learnify.common.security.AuthUser;
import com.learnify.common.web.ApiException;
import com.learnify.enrollment.domain.Certificate;
import com.learnify.enrollment.domain.CertificateRepository;
import com.learnify.enrollment.domain.Enrollment;
import com.learnify.enrollment.domain.EnrollmentRepository;
import com.learnify.enrollment.domain.LessonProgressRepository;
import com.learnify.enrollment.domain.TestBonusAwardRepository;
import com.learnify.enrollment.web.EnrollmentDtos.CourseEnrollmentStats;
import com.learnify.enrollment.web.EnrollmentDtos.DayEnrollments;
import com.learnify.enrollment.web.EnrollmentDtos.EnrollmentDetail;
import com.learnify.enrollment.web.EnrollmentDtos.EnrollmentView;
import com.learnify.enrollment.web.EnrollmentDtos.PlatformEnrollmentStats;
import com.learnify.enrollment.web.EnrollmentDtos.StudentProgress;
import com.learnify.enrollment.web.EnrollmentDtos.TopCourse;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

@Slf4j
/**
 * Enrollments and progress. Methods that ask other services something do so outside a transaction
 * ({@code NOT_SUPPORTED}), so a slow neighbour cannot use up this service's database connections.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class EnrollmentService {

    private final EnrollmentRepository enrollments;
    private final LessonProgressRepository lessonProgress;
    private final TestBonusAwardRepository bonusAwards;
    private final CertificateRepository certificates;
    private final CompletionService completion;
    private final CourseClient courseClient;
    private final UserClient userClient;
    private final PaymentClient paymentClient;
    private final TransactionTemplate tx;

    /**
     * Enrolls the caller. A premium course with a price needs an active subscription or a completed purchase
     * (checked with user-service and payment-service). Enrolling twice returns the existing enrollment.
     */
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public EnrollmentView enroll(AuthUser user, UUID courseId) {
        CourseSummary course = courseClient.findSummary(courseId)
                .orElseThrow(() -> ApiException.notFound("Course not found"));
        Optional<Enrollment> existing = enrollments.findByStudentIdAndCourseId(user.id(), courseId);
        if (existing.isEmpty()) {
            if (user.id().equals(course.teacherId())) {
                throw ApiException.badRequest("You teach this course");
            }
            if (!course.published()) {
                throw ApiException.notFound("Course not found");
            }
        }
        boolean needsPayment = course.requiresAccess()
                && existing.map(e -> Enrollment.SUBSCRIPTION.equals(e.getSource())).orElse(true);
        String source = needsPayment ? paidSource(courseId) : Enrollment.FREE;
        return tx.execute(status -> {
            enrollments.insertIfAbsent(UUID.randomUUID(), user.id(), user.displayName(), courseId, course.title(),
                    course.teacherName(), source);
            Enrollment enrollment = lockEnrollment(user.id(), courseId);
            if (enrollment.getTeacherName() == null) {
                enrollment.setTeacherName(course.teacherName());
            }
            if (Enrollment.SUBSCRIPTION.equals(enrollment.getSource()) && Enrollment.PURCHASE.equals(source)) {
                enrollment.setSource(source);
            }
            return view(enrollment);
        });
    }

    private String paidSource(UUID courseId) {
        if (paymentClient.hasPurchasedCourse(courseId)) {
            return Enrollment.PURCHASE;
        }
        if (userClient.mySubscription().active()) {
            return Enrollment.SUBSCRIPTION;
        }
        throw ApiException.paymentRequired("This is a premium course: buy it or upgrade your plan to enroll");
    }

    /** Whether the caller may open the course now. Courses taken on a plan are open while the plan is active. */
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public CourseAccessStatus access(AuthUser user, UUID courseId) {
        return enrollments.findByStudentIdAndCourseId(user.id(), courseId)
                .map(e -> new CourseAccessStatus(true,
                        !Enrollment.SUBSCRIPTION.equals(e.getSource()) || userClient.mySubscription().active()))
                .orElse(new CourseAccessStatus(false, false));
    }

    /** Called when a course purchase completes, so the student is enrolled even if the app never returns. */
    public void enrollFromPurchase(PaymentCompletedEvent event) {
        int inserted = enrollments.insertIfAbsent(UUID.randomUUID(), event.userId(), event.userName(), event.courseId(),
                event.courseTitle() == null ? "Course" : event.courseTitle(), null, Enrollment.PURCHASE);
        if (inserted == 0) {
            enrollments.upgradeToPurchase(event.userId(), event.courseId());
        }
        log.info("Payment {} for course {}: {}", event.paymentId(), event.courseId(),
                inserted == 1 ? "student enrolled" : "student was already enrolled");
    }

    public void refundPurchase(PaymentRefundedEvent event) {
        enrollments.downgradeRefunded(event.userId(), event.courseId());
    }

    @Transactional(readOnly = true)
    public List<EnrollmentView> mine(AuthUser user) {
        List<Enrollment> list = enrollments.findByStudentIdOrderByCreatedAtDesc(user.id());
        Map<UUID, Certificate> certificatesByEnrollment = certificatesFor(list.stream().map(Enrollment::getId).toList());
        return list.stream().map(e -> view(e, certificatesByEnrollment.get(e.getId()))).toList();
    }

    @Transactional(readOnly = true)
    public EnrollmentDetail detail(AuthUser user, UUID courseId) {
        return detail(requireEnrollment(user.id(), courseId));
    }

    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public EnrollmentDetail completeLesson(AuthUser user, UUID courseId, UUID lessonId) {
        CourseSummary course = courseClient.getSummary(courseId);
        if (!course.lessonIds().contains(lessonId)) {
            throw ApiException.notFound("Lesson not found in this course");
        }
        requireAccess(user, courseId);
        return tx.execute(status -> {
            Enrollment enrollment = lockEnrollment(user.id(), courseId);
            lessonProgress.insertIfAbsent(UUID.randomUUID(), enrollment.getId(), lessonId);
            completion.recomputeProgress(enrollment, course.lessonIds());
            completion.checkCompletion(enrollment);
            return detail(enrollment);
        });
    }

    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public EnrollmentDetail uncompleteLesson(AuthUser user, UUID courseId, UUID lessonId) {
        CourseSummary course = courseClient.getSummary(courseId);
        return tx.execute(status -> {
            Enrollment enrollment = lockEnrollment(user.id(), courseId);
            lessonProgress.deleteOne(enrollment.getId(), lessonId);
            completion.recomputeProgress(enrollment, course.lessonIds());
            return detail(enrollment);
        });
    }

    private void requireAccess(AuthUser user, UUID courseId) {
        CourseAccessStatus status = access(user, courseId);
        if (!status.enrolled()) {
            throw ApiException.notFound("You are not enrolled in this course");
        }
        if (!status.active()) {
            throw ApiException.paymentRequired("Your plan has ended. Renew it or buy this course to continue. Your progress is saved.");
        }
    }

    public void recordWatch(AuthUser user, UUID courseId, int minutes) {
        if (enrollments.addWatchMinutes(user.id(), courseId, minutes) == 0) {
            throw ApiException.notFound("You are not enrolled in this course");
        }
    }

    /** +10 progress for a test graded above 75%, once per test. */
    public void awardTestBonus(SubmissionGradedEvent event) {
        Optional<Enrollment> found = enrollments.findForUpdate(event.studentId(), event.courseId());
        if (found.isEmpty()) {
            log.warn("Graded test {} for a student who is not enrolled in course {}", event.assignmentId(), event.courseId());
            return;
        }
        Enrollment enrollment = found.get();
        int inserted = bonusAwards.insertIfAbsent(UUID.randomUUID(), enrollment.getId(), event.assignmentId(),
                event.submissionId(), CompletionService.TEST_BONUS);
        if (inserted == 1) {
            enrollment.setTestProgressBonus(enrollment.getTestProgressBonus() + CompletionService.TEST_BONUS);
            completion.checkCompletion(enrollment);
        }
    }

    /** Everyone enrolled in the teacher's courses, with their progress in each. */
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public List<TeachingStudent> teachingStudents(AuthUser user) {
        List<UUID> courseIds = courseClient.teaching().stream().map(CourseSummary::id).toList();
        if (courseIds.isEmpty()) {
            return List.of();
        }
        return enrollments.findByCourseIdInOrderByCreatedAtAsc(courseIds).stream()
                .filter(e -> !e.getStudentId().equals(user.id()))
                .collect(Collectors.groupingBy(Enrollment::getStudentId, LinkedHashMap::new, Collectors.toList()))
                .entrySet().stream()
                .map(entry -> {
                    List<Enrollment> list = entry.getValue();
                    int average = (int) Math.round(list.stream().mapToInt(Enrollment::combinedProgress).average().orElse(0));
                    return new TeachingStudent(entry.getKey(), list.get(list.size() - 1).getStudentName(), average,
                            list.stream().mapToInt(Enrollment::getVideoMinutesWatched).sum(),
                            list.stream().map(e -> new TeachingStudent.Course(e.getCourseId(), e.getCourseTitle(), e.getProgress(),
                                    e.getTestProgressBonus(), e.combinedProgress(), e.getVideoMinutesWatched(), e.getCreatedAt(),
                                    e.getCompletedAt())).toList());
                })
                .toList();
    }

    /** Platform-wide numbers for the admin console. Days are counted in Indian time. */
    @Transactional(readOnly = true)
    public PlatformEnrollmentStats platformStats(int days) {
        EnrollmentRepository.Totals totals = enrollments.totals();
        return new PlatformEnrollmentStats(totals.getEnrollments(), totals.getStudents(), totals.getCompletions(),
                oneDecimal(totals.getAverageProgress()), totals.getMinutesWatched(),
                enrollments.perDay(days).stream()
                        .map(d -> new DayEnrollments(d.getDay(), d.getEnrollments(), d.getCompletions())).toList(),
                enrollments.topCourses().stream()
                        .map(c -> new TopCourse(c.getCourseId(), c.getCourseTitle(), c.getStudents(), c.getCompleted(),
                                oneDecimal(c.getAverageProgress()))).toList());
    }

    private static double oneDecimal(double value) {
        return Math.round(value * 10) / 10.0;
    }

    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public List<StudentProgress> students(AuthUser user, UUID courseId) {
        CourseSummary course = courseClient.getSummary(courseId);
        if (!user.isAdmin() && !user.id().equals(course.teacherId())) {
            throw ApiException.forbidden("Only the course's teacher or an admin can see its students");
        }
        return enrollments.findByCourseIdOrderByCreatedAtAsc(courseId).stream()
                .map(e -> new StudentProgress(e.getId(), e.getStudentId(), e.getStudentName(), e.getProgress(),
                        e.getTestProgressBonus(), e.combinedProgress(), e.getVideoMinutesWatched(), e.getSource(),
                        e.getCreatedAt(), e.getCompletedAt()))
                .toList();
    }

    /** Enrollment counts per course; teachers only see their own courses. */
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public List<CourseEnrollmentStats> stats(AuthUser user, Collection<UUID> courseIds) {
        if (courseIds.isEmpty()) {
            return List.of();
        }
        List<UUID> allowed = user.isAdmin() ? List.copyOf(courseIds)
                : courseClient.findSummaries(courseIds).stream()
                        .filter(s -> user.id().equals(s.teacherId()))
                        .map(CourseSummary::id)
                        .toList();
        if (allowed.isEmpty()) {
            return List.of();
        }
        return enrollments.statsFor(allowed).stream()
                .map(s -> new CourseEnrollmentStats(s.getCourseId(), s.getStudents(), s.getCompleted(),
                        oneDecimal(s.getAverageProgress())))
                .toList();
    }

    private Enrollment requireEnrollment(UUID studentId, UUID courseId) {
        return enrollments.findByStudentIdAndCourseId(studentId, courseId)
                .orElseThrow(() -> ApiException.notFound("You are not enrolled in this course"));
    }

    private Enrollment lockEnrollment(UUID studentId, UUID courseId) {
        return enrollments.findForUpdate(studentId, courseId)
                .orElseThrow(() -> ApiException.notFound("You are not enrolled in this course"));
    }

    private EnrollmentDetail detail(Enrollment enrollment) {
        return new EnrollmentDetail(view(enrollment), lessonProgress.findLessonIds(enrollment.getId()),
                enrollment.getVideoMinutesWatched());
    }

    private EnrollmentView view(Enrollment enrollment) {
        return view(enrollment, certificates.findByEnrollmentId(enrollment.getId()).orElse(null));
    }

    private Map<UUID, Certificate> certificatesFor(Collection<UUID> enrollmentIds) {
        if (enrollmentIds.isEmpty()) {
            return Map.of();
        }
        return certificates.findByEnrollmentIdIn(enrollmentIds).stream()
                .collect(Collectors.toMap(Certificate::getEnrollmentId, Function.identity()));
    }

    static EnrollmentView view(Enrollment e, Certificate certificate) {
        return new EnrollmentView(e.getId(), e.getStudentId(), e.getCourseId(), e.getCourseTitle(), e.getTeacherName(),
                e.getProgress(), e.getTestProgressBonus(), e.combinedProgress(), e.getSource(), e.getCreatedAt(),
                e.getCompletedAt(), certificate == null ? null : certificate.getId(),
                certificate == null ? null : certificate.getCertificateNumber());
    }
}
