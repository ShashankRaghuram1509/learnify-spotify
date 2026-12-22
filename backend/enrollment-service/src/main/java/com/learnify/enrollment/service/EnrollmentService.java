package com.learnify.enrollment.service;

import com.learnify.common.client.CourseClient;
import com.learnify.common.client.CourseSummary;
import com.learnify.common.client.PaymentClient;
import com.learnify.common.client.UserClient;
import com.learnify.common.events.PaymentCompletedEvent;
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
import com.learnify.enrollment.web.EnrollmentDtos.EnrollmentDetail;
import com.learnify.enrollment.web.EnrollmentDtos.EnrollmentView;
import com.learnify.enrollment.web.EnrollmentDtos.StudentProgress;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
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

    /**
     * Enrolls the caller. A premium course with a price needs an active subscription or a completed purchase
     * (checked with user-service and payment-service). Enrolling twice returns the existing enrollment.
     */
    public EnrollmentView enroll(AuthUser user, UUID courseId) {
        CourseSummary course = courseClient.findSummary(courseId)
                .orElseThrow(() -> ApiException.notFound("Course not found"));
        Optional<Enrollment> existing = enrollments.findByStudentIdAndCourseId(user.id(), courseId);
        if (existing.isPresent()) {
            Enrollment enrollment = existing.get();
            if (enrollment.getTeacherName() == null) {
                enrollment.setTeacherName(course.teacherName());
            }
            return view(enrollment);
        }
        if (user.id().equals(course.teacherId())) {
            throw ApiException.badRequest("You teach this course");
        }
        String source = Enrollment.FREE;
        if (course.requiresAccess()) {
            if (userClient.mySubscription().active()) {
                source = Enrollment.SUBSCRIPTION;
            } else if (paymentClient.hasPurchasedCourse(courseId)) {
                source = Enrollment.PURCHASE;
            } else {
                throw ApiException.paymentRequired("This is a premium course: buy it or upgrade your plan to enroll");
            }
        }
        enrollments.insertIfAbsent(UUID.randomUUID(), user.id(), user.displayName(), courseId, course.title(),
                course.teacherName(), source);
        return view(requireEnrollment(user.id(), courseId));
    }

    /** Called when a course purchase completes, so the student is enrolled even if the app never returns. */
    public void enrollFromPurchase(PaymentCompletedEvent event) {
        int inserted = enrollments.insertIfAbsent(UUID.randomUUID(), event.userId(), event.userName(), event.courseId(),
                event.courseTitle() == null ? "Course" : event.courseTitle(), null, Enrollment.PURCHASE);
        log.info("Payment {} for course {}: {}", event.paymentId(), event.courseId(),
                inserted == 1 ? "student enrolled" : "student was already enrolled");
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

    public EnrollmentDetail completeLesson(AuthUser user, UUID courseId, UUID lessonId) {
        CourseSummary course = courseClient.getSummary(courseId);
        if (!course.lessonIds().contains(lessonId)) {
            throw ApiException.notFound("Lesson not found in this course");
        }
        Enrollment enrollment = lockEnrollment(user.id(), courseId);
        lessonProgress.insertIfAbsent(UUID.randomUUID(), enrollment.getId(), lessonId);
        completion.recomputeProgress(enrollment, course.lessonIds());
        completion.checkCompletion(enrollment);
        return detail(enrollment);
    }

    public EnrollmentDetail uncompleteLesson(AuthUser user, UUID courseId, UUID lessonId) {
        CourseSummary course = courseClient.getSummary(courseId);
        Enrollment enrollment = lockEnrollment(user.id(), courseId);
        lessonProgress.deleteOne(enrollment.getId(), lessonId);
        completion.recomputeProgress(enrollment, course.lessonIds());
        return detail(enrollment);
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

    @Transactional(readOnly = true)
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
    @Transactional(readOnly = true)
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
                        Math.round(s.getAverageProgress() * 10) / 10.0))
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
