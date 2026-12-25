package com.learnify.assessment.service;

import com.learnify.assessment.domain.Assignment;
import com.learnify.assessment.domain.AssignmentRepository;
import com.learnify.assessment.domain.Submission;
import com.learnify.assessment.domain.SubmissionRepository;
import com.learnify.assessment.domain.TestBlock;
import com.learnify.assessment.domain.TestBlockRepository;
import com.learnify.assessment.web.AssessmentDtos.AssignmentRequest;
import com.learnify.assessment.web.AssessmentDtos.AssignmentView;
import com.learnify.assessment.web.AssessmentDtos.StudentAssignment;
import com.learnify.assessment.web.AssessmentDtos.SubmissionView;
import com.learnify.assessment.web.AssessmentDtos.TeacherAssignment;
import com.learnify.common.client.CourseSummary;
import com.learnify.common.client.EnrollmentClient;
import com.learnify.common.client.EnrollmentSummary;
import com.learnify.common.client.TeachingStudent;
import com.learnify.common.events.Events;
import com.learnify.common.events.NotificationRequestedEvent;
import com.learnify.common.messaging.OutboxService;
import com.learnify.common.security.AuthUser;
import com.learnify.common.storage.StorageService;
import com.learnify.common.web.ApiException;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AssignmentService {

    private static final int ADMIN_LIST_LIMIT = 300;
    private static final DateTimeFormatter DUE = DateTimeFormatter.ofPattern("d MMM, h:mm a", Locale.ENGLISH)
            .withZone(ZoneId.of("Asia/Kolkata"));

    private final AssignmentRepository assignments;
    private final SubmissionRepository submissions;
    private final TestBlockRepository blocks;
    private final AssessmentAccess access;
    private final EnrollmentClient enrollmentClient;
    private final OutboxService outbox;
    private final TransactionTemplate tx;

    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public AssignmentView create(AuthUser user, AssignmentRequest request) {
        CourseSummary course = access.requireTeachableCourse(user, request.courseId());
        Assignment assignment = new Assignment(course.id(), course.title(), course.teacherId());
        apply(assignment, request);
        List<UUID> audience = assignment.isPublished() ? students(user, course.id()) : List.of();
        return tx.execute(status -> {
            Assignment saved = assignments.saveAndFlush(assignment);
            announce(saved, audience);
            return Views.assignment(saved);
        });
    }

    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public AssignmentView update(AuthUser user, UUID id, AssignmentRequest request) {
        Assignment current = access.requireManageable(user, id);
        if (!current.getCourseId().equals(request.courseId())) {
            throw ApiException.badRequest("An assignment cannot move to another course");
        }
        boolean becomesVisible = !current.isPublished() && Boolean.TRUE.equals(request.published());
        List<UUID> audience = becomesVisible ? students(user, current.getCourseId()) : List.of();
        return tx.execute(status -> {
            Assignment assignment = access.requireAssignment(id);
            apply(assignment, request);
            assignments.saveAndFlush(assignment);
            announce(assignment, audience);
            return Views.assignment(assignment);
        });
    }

    /** Everyone enrolled in the teacher's course. An admin who creates work for a teacher does not send notifications. */
    private List<UUID> students(AuthUser user, UUID courseId) {
        if (!user.isTeacher()) {
            return List.of();
        }
        return enrollmentClient.teachingStudents().stream()
                .filter(s -> s.courses().stream().anyMatch(c -> c.courseId().equals(courseId)))
                .map(TeachingStudent::studentId).toList();
    }

    private void announce(Assignment assignment, List<UUID> students) {
        String due = assignment.getDueDate() == null ? "" : " Due " + DUE.format(assignment.getDueDate()) + ".";
        students.forEach(student -> outbox.enqueue(Events.NOTIFICATION_REQUESTED, NotificationRequestedEvent.of(student, "assignment",
                (assignment.isTest() ? "New test: " : "New assignment: ") + assignment.getTitle(),
                assignment.getCourseTitle() + "." + due, "/assignment/" + assignment.getId(), false)));
    }

    @Transactional
    public void delete(AuthUser user, UUID id) {
        assignments.delete(access.requireManageable(user, id));
    }

    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public AssignmentView get(AuthUser user, UUID id) {
        Assignment assignment = access.requireViewable(user, id);
        boolean locked = assignment.isTest() && !access.canManage(user, assignment)
                && submissions.findStarted(user.id(), List.of(id)).isEmpty();
        return Views.assignment(assignment, locked);
    }

    /** Assignments of one course: all of them for its teacher, published ones for enrolled students. */
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public List<AssignmentView> forCourse(AuthUser user, UUID courseId) {
        List<Assignment> list = assignments.findByCourseIdOrderByCreatedAtDesc(courseId);
        boolean manager = user.isAdmin() || list.stream().anyMatch(a -> a.getTeacherId().equals(user.id()))
                || access.teaches(user, courseId);
        if (manager) {
            return list.stream().map(Views::assignment).toList();
        }
        if (!access.isEnrolled(courseId)) {
            throw ApiException.forbidden("Enroll in this course to see its assignments");
        }
        List<Assignment> visible = list.stream().filter(Assignment::isPublished).toList();
        if (visible.isEmpty()) {
            return List.of();
        }
        Set<UUID> started = submissions.findStarted(user.id(), visible.stream().map(Assignment::getId).toList());
        return visible.stream().map(a -> Views.assignment(a, a.isTest() && !started.contains(a.getId()))).toList();
    }

    /** Every published assignment of the student's courses with their latest attempt, soonest due first. */
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public List<StudentAssignment> mine(AuthUser user) {
        List<UUID> courseIds = enrollmentClient.myEnrollments().stream().map(EnrollmentSummary::courseId).toList();
        if (courseIds.isEmpty()) {
            return List.of();
        }
        List<Assignment> list = assignments.findPublishedForCourses(courseIds);
        if (list.isEmpty()) {
            return List.of();
        }
        List<UUID> ids = list.stream().map(Assignment::getId).toList();
        Map<UUID, List<Submission>> byAssignment = submissions.findByStudentIdAndAssignmentIdIn(user.id(), ids).stream()
                .collect(Collectors.groupingBy(Submission::getAssignmentId));
        Map<UUID, TestBlock> blocksByAssignment = blocks.findByStudentIdAndAssignmentIdIn(user.id(), ids).stream()
                .collect(Collectors.toMap(TestBlock::getAssignmentId, Function.identity()));
        Instant now = Instant.now();
        return list.stream().map(a -> {
            List<Submission> attempts = byAssignment.getOrDefault(a.getId(), List.of());
            SubmissionView latest = attempts.stream().max(Comparator.comparingInt(Submission::getAttemptNumber))
                    .map(s -> Views.submission(s, a.getTotalMarks())).orElse(null);
            TestBlock block = blocksByAssignment.get(a.getId());
            Instant blockedUntil = block != null && block.isBlocked(now) ? block.getBlockedUntil() : null;
            return new StudentAssignment(Views.assignment(a, a.isTest() && attempts.isEmpty()), latest, attempts.size(), blockedUntil);
        }).toList();
    }

    /** Assignments a teacher manages (an admin sees the newest of all teachers), with submission counts. */
    public List<TeacherAssignment> teaching(AuthUser user) {
        List<Assignment> list = user.isAdmin() ? assignments.findAllByOrderByCreatedAtDesc(Limit.of(ADMIN_LIST_LIMIT))
                : assignments.findByTeacherIdOrderByCreatedAtDesc(user.id());
        if (list.isEmpty()) {
            return List.of();
        }
        Map<UUID, SubmissionRepository.SubmissionCounts> counts = submissions
                .countsFor(list.stream().map(Assignment::getId).toList()).stream()
                .collect(Collectors.toMap(SubmissionRepository.SubmissionCounts::getAssignmentId, Function.identity()));
        return list.stream().map(a -> {
            SubmissionRepository.SubmissionCounts c = counts.get(a.getId());
            return new TeacherAssignment(Views.assignment(a), c == null ? 0 : c.getSubmissions(),
                    c == null ? 0 : c.getPendingGrading());
        }).toList();
    }

    private void apply(Assignment assignment, AssignmentRequest request) {
        assignment.setTitle(request.title().trim());
        assignment.setDescription(request.description());
        assignment.setType(request.type());
        assignment.setDueDate(request.dueDate());
        assignment.setTotalMarks(request.totalMarks());
        // null keeps the current attachment (clients never see a file's storage key); "" removes it.
        String attachment = request.attachmentUrl() == null
                ? assignment.getAttachmentUrl()
                : validateAttachment(assignment.getCourseId(), request.attachmentUrl());
        if (Assignment.TEST.equals(request.type())) {
            boolean externalForm = Views.isHttpUrl(attachment);
            if (request.durationMinutes() == null && !externalForm) {
                throw ApiException.badRequest("A test needs durationMinutes (or a link to an external form)");
            }
            assignment.setDurationMinutes(request.durationMinutes());
            assignment.setMaxAttempts(request.maxAttempts());
            assignment.setProctoringEnabled(request.proctoringEnabled());
        } else {
            assignment.setDurationMinutes(null);
            assignment.setMaxAttempts(null);
            assignment.setProctoringEnabled(false);
        }
        assignment.setAllowLateSubmission(request.allowLateSubmission());
        assignment.setAttachmentUrl(attachment);
        if (request.published() != null) {
            assignment.setPublished(request.published());
        }
    }

    static String validateAttachment(UUID courseId, String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        String trimmed = value.trim();
        if (Views.isHttpUrl(trimmed)) {
            return trimmed;
        }
        if (trimmed.startsWith(UploadPrefixes.attachments(courseId)) && !trimmed.contains("..")) {
            return trimmed;
        }
        throw ApiException.badRequest("attachmentUrl must be an http(s) link or a file uploaded for this course");
    }

    /** S3 key prefixes for assessment files. */
    static final class UploadPrefixes {
        private UploadPrefixes() {
        }

        static String attachments(UUID courseId) {
            return StorageService.PRIVATE_PREFIX + "assignments/" + courseId + "/";
        }

        static String answers(UUID assignmentId, UUID studentId) {
            return StorageService.PRIVATE_PREFIX + "submissions/" + assignmentId + "/" + studentId + "/";
        }
    }
}
