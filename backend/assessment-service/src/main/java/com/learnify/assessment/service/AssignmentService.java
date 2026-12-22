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
import com.learnify.common.security.AuthUser;
import com.learnify.common.storage.StorageService;
import com.learnify.common.web.ApiException;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AssignmentService {

    private final AssignmentRepository assignments;
    private final SubmissionRepository submissions;
    private final TestBlockRepository blocks;
    private final AssessmentAccess access;
    private final EnrollmentClient enrollmentClient;

    @Transactional
    public AssignmentView create(AuthUser user, AssignmentRequest request) {
        CourseSummary course = access.requireTeachableCourse(user, request.courseId());
        Assignment assignment = new Assignment(course.id(), course.title(), course.teacherId());
        apply(assignment, request);
        return Views.assignment(assignments.save(assignment));
    }

    @Transactional
    public AssignmentView update(AuthUser user, UUID id, AssignmentRequest request) {
        Assignment assignment = access.requireManageable(user, id);
        if (!assignment.getCourseId().equals(request.courseId())) {
            throw ApiException.badRequest("An assignment cannot move to another course");
        }
        apply(assignment, request);
        return Views.assignment(assignments.saveAndFlush(assignment));
    }

    @Transactional
    public void delete(AuthUser user, UUID id) {
        assignments.delete(access.requireManageable(user, id));
    }

    public AssignmentView get(AuthUser user, UUID id) {
        return Views.assignment(access.requireViewable(user, id));
    }

    /** Assignments of one course: all of them for its teacher, published ones for enrolled students. */
    public List<AssignmentView> forCourse(AuthUser user, UUID courseId) {
        List<Assignment> list = assignments.findByCourseIdOrderByCreatedAtDesc(courseId);
        boolean manager = user.isAdmin() || list.stream().anyMatch(a -> a.getTeacherId().equals(user.id()));
        if (!manager) {
            if (!access.isEnrolled(courseId)) {
                throw ApiException.forbidden("Enroll in this course to see its assignments");
            }
            list = list.stream().filter(Assignment::isPublished).toList();
        }
        return list.stream().map(Views::assignment).toList();
    }

    /** Every published assignment of the student's courses with their latest attempt, soonest due first. */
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
            return new StudentAssignment(Views.assignment(a), latest, attempts.size(), blockedUntil);
        }).toList();
    }

    /** Assignments a teacher manages (an admin sees all), with submission counts. */
    public List<TeacherAssignment> teaching(AuthUser user) {
        List<Assignment> list = user.isAdmin() ? assignments.findAllByOrderByCreatedAtDesc()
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
