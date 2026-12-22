package com.learnify.assessment.service;

import com.learnify.assessment.domain.Assignment;
import com.learnify.assessment.domain.AssignmentRepository;
import com.learnify.assessment.domain.ProctoringEvent;
import com.learnify.assessment.domain.ProctoringEventRepository;
import com.learnify.assessment.domain.Submission;
import com.learnify.assessment.domain.SubmissionRepository;
import com.learnify.assessment.domain.TestBlock;
import com.learnify.assessment.domain.TestBlockRepository;
import com.learnify.assessment.web.AssessmentDtos.GradeRequest;
import com.learnify.assessment.web.AssessmentDtos.ProctoringEventRequest;
import com.learnify.assessment.web.AssessmentDtos.ProctoringResult;
import com.learnify.assessment.web.AssessmentDtos.SubmissionDetail;
import com.learnify.assessment.web.AssessmentDtos.SubmissionView;
import com.learnify.assessment.web.AssessmentDtos.SubmitRequest;
import com.learnify.common.events.Events;
import com.learnify.common.events.SubmissionGradedEvent;
import com.learnify.common.messaging.OutboxService;
import com.learnify.common.security.AuthUser;
import com.learnify.common.web.ApiException;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Submissions and timed test attempts. Proctoring rules follow the original app: an attempt that ends with
 * {@value #FAIL_THRESHOLD} or more violations is a failed attempt, and the third failed attempt blocks the test for
 * 10 days.
 */
@Slf4j
@Service
@RequiredArgsConstructor
@Transactional
public class SubmissionService {

    public static final int FAIL_THRESHOLD = 10;
    static final int FAILED_ATTEMPTS_BEFORE_BLOCK = 3;
    static final Duration BLOCK_LENGTH = Duration.ofDays(10);
    /** Extra time accepted after a test's limit, for slow networks. */
    static final Duration GRACE = Duration.ofMinutes(2);

    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("d MMM yyyy", Locale.ENGLISH)
            .withZone(ZoneId.of("Asia/Kolkata"));

    private final AssignmentRepository assignments;
    private final SubmissionRepository submissions;
    private final ProctoringEventRepository proctoringEvents;
    private final TestBlockRepository blocks;
    private final AssessmentAccess access;
    private final OutboxService outbox;

    /** Submits (or replaces, until graded) the answer to an assignment. */
    public SubmissionView submitAssignment(AuthUser user, UUID assignmentId, SubmitRequest request) {
        Assignment assignment = access.requireViewable(user, assignmentId);
        if (assignment.isTest()) {
            throw ApiException.badRequest("Start a test attempt instead");
        }
        requireStudentAccess(user, assignment);
        Instant now = Instant.now();
        boolean late = assignment.getDueDate() != null && now.isAfter(assignment.getDueDate());
        if (late && !assignment.isAllowLateSubmission()) {
            throw ApiException.badRequest("The deadline has passed");
        }
        Submission submission = submissions.findByAssignmentIdAndStudentIdOrderByAttemptNumberDesc(assignmentId, user.id())
                .stream().findFirst()
                .orElseGet(() -> new Submission(assignmentId, user.id(), user.displayName(), 1, Submission.SUBMITTED));
        if (Submission.GRADED.equals(submission.getStatus())) {
            throw ApiException.conflict("This assignment is already graded");
        }
        applyAnswer(submission, assignment, user, request);
        submission.setStatus(Submission.SUBMITTED);
        submission.setStudentName(user.displayName());
        submission.setSubmittedAt(now);
        submission.setLate(late);
        return Views.submission(submissions.saveAndFlush(submission), assignment.getTotalMarks());
    }

    /** Starts a timed test attempt, or resumes the one in progress. */
    public SubmissionView startAttempt(AuthUser user, UUID assignmentId) {
        Assignment assignment = access.requireViewable(user, assignmentId);
        if (!assignment.isTest()) {
            throw ApiException.badRequest("Only tests have attempts");
        }
        requireStudentAccess(user, assignment);
        Instant now = Instant.now();
        blocks.findByStudentIdAndAssignmentId(user.id(), assignmentId).filter(b -> b.isBlocked(now)).ifPresent(b -> {
            throw ApiException.forbidden("Because of repeated proctoring violations you can take this test again on "
                    + DATE.format(b.getBlockedUntil()));
        });
        List<Submission> attempts = submissions.findByAssignmentIdAndStudentIdOrderByAttemptNumberDesc(assignmentId, user.id());
        for (Submission attempt : attempts) {
            if (attempt.isInProgress()) {
                if (attempt.getDeadlineAt() == null || now.isBefore(attempt.getDeadlineAt().plus(GRACE))) {
                    return Views.submission(attempt, assignment.getTotalMarks());
                }
                finalizeAttempt(attempt, assignment, attempt.getDeadlineAt());
            }
        }
        if (assignment.getMaxAttempts() != null && attempts.size() >= assignment.getMaxAttempts()) {
            throw ApiException.conflict("You have used all " + assignment.getMaxAttempts() + " attempts");
        }
        if (assignment.getDueDate() != null && now.isAfter(assignment.getDueDate()) && !assignment.isAllowLateSubmission()) {
            throw ApiException.badRequest("The deadline has passed");
        }
        int number = attempts.isEmpty() ? 1 : attempts.get(0).getAttemptNumber() + 1;
        Submission attempt = new Submission(assignmentId, user.id(), user.displayName(), number, Submission.IN_PROGRESS);
        attempt.setStartedAt(now);
        if (assignment.getDurationMinutes() != null) {
            attempt.setDeadlineAt(now.plus(Duration.ofMinutes(assignment.getDurationMinutes())));
        }
        return Views.submission(submissions.saveAndFlush(attempt), assignment.getTotalMarks());
    }

    /** Hands in a test attempt. Answers arriving after the time limit (plus grace) are kept but marked late. */
    public SubmissionView submitAttempt(AuthUser user, UUID submissionId, SubmitRequest request) {
        Submission attempt = submissions.findForUpdate(submissionId)
                .filter(s -> s.getStudentId().equals(user.id()))
                .orElseThrow(() -> ApiException.notFound("Attempt not found"));
        Assignment assignment = access.requireAssignment(attempt.getAssignmentId());
        if (!attempt.isInProgress()) {
            throw ApiException.conflict("This attempt was already submitted");
        }
        applyAnswer(attempt, assignment, user, request);
        Instant now = Instant.now();
        attempt.setLate(attempt.getDeadlineAt() != null && now.isAfter(attempt.getDeadlineAt().plus(GRACE)));
        finalizeAttempt(attempt, assignment, now);
        return Views.submission(attempt, assignment.getTotalMarks());
    }

    public ProctoringResult recordProctoringEvent(AuthUser user, UUID submissionId, ProctoringEventRequest request) {
        Submission attempt = submissions.findById(submissionId)
                .filter(s -> s.getStudentId().equals(user.id()))
                .orElseThrow(() -> ApiException.notFound("Attempt not found"));
        Assignment assignment = access.requireAssignment(attempt.getAssignmentId());
        if (!attempt.isInProgress() || !assignment.isProctoringEnabled()) {
            return new ProctoringResult(attempt.getViolationCount(), FAIL_THRESHOLD);
        }
        proctoringEvents.save(new ProctoringEvent(submissionId, request.eventType(), request.details(), Instant.now()));
        submissions.incrementViolations(submissionId);
        return new ProctoringResult(attempt.getViolationCount() + 1, FAIL_THRESHOLD);
    }

    public SubmissionView grade(AuthUser user, UUID submissionId, GradeRequest request) {
        Submission submission = submissions.findForUpdate(submissionId)
                .orElseThrow(() -> ApiException.notFound("Submission not found"));
        Assignment assignment = access.requireManageable(user, submission.getAssignmentId());
        if (submission.isInProgress()) {
            throw ApiException.conflict("The student has not submitted this attempt yet");
        }
        if (request.marksObtained() > assignment.getTotalMarks()) {
            throw ApiException.badRequest("Marks cannot exceed " + assignment.getTotalMarks());
        }
        Instant now = Instant.now();
        submission.setMarksObtained(request.marksObtained());
        submission.setFeedback(request.feedback() == null || request.feedback().isBlank() ? null : request.feedback().trim());
        submission.setStatus(Submission.GRADED);
        submission.setGradedBy(user.id());
        submission.setGradedAt(now);
        outbox.enqueue(Events.SUBMISSION_GRADED, new SubmissionGradedEvent(UUID.randomUUID(), submission.getId(),
                assignment.getId(), assignment.getCourseId(), submission.getStudentId(), assignment.getType(),
                request.marksObtained(), assignment.getTotalMarks(), now));
        return Views.submission(submission, assignment.getTotalMarks());
    }

    @Transactional(readOnly = true)
    public List<SubmissionView> forAssignment(AuthUser user, UUID assignmentId) {
        Assignment assignment = access.requireManageable(user, assignmentId);
        return submissions.findByAssignmentIdOrderBySubmittedAtDescCreatedAtDesc(assignmentId).stream()
                .map(s -> Views.submission(s, assignment.getTotalMarks()))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<SubmissionView> mineFor(AuthUser user, UUID assignmentId) {
        Assignment assignment = access.requireAssignment(assignmentId);
        return submissions.findByAssignmentIdAndStudentIdOrderByAttemptNumberDesc(assignmentId, user.id()).stream()
                .map(s -> Views.submission(s, assignment.getTotalMarks()))
                .toList();
    }

    /** The student sees their own submission; the teacher also sees its proctoring log. */
    @Transactional(readOnly = true)
    public SubmissionDetail detail(AuthUser user, UUID submissionId) {
        Submission submission = submissions.findById(submissionId)
                .orElseThrow(() -> ApiException.notFound("Submission not found"));
        Assignment assignment = access.requireAssignment(submission.getAssignmentId());
        boolean manager = access.canManage(user, assignment);
        if (!manager && !submission.getStudentId().equals(user.id())) {
            throw ApiException.notFound("Submission not found");
        }
        return new SubmissionDetail(Views.submission(submission, assignment.getTotalMarks()), Views.assignment(assignment),
                proctoringEvents.findBySubmissionIdOrderByOccurredAtAsc(submissionId).stream().map(Views::event).toList());
    }

    /** Closes an attempt whose time ran out without the student submitting it (see ExpiredAttemptsJob). */
    public void finalizeExpired(UUID submissionId) {
        submissions.findForUpdate(submissionId).filter(Submission::isInProgress).ifPresent(attempt ->
                finalizeAttempt(attempt, access.requireAssignment(attempt.getAssignmentId()), attempt.getDeadlineAt()));
    }

    /** Closes a test attempt and applies the proctoring rule. */
    void finalizeAttempt(Submission attempt, Assignment assignment, Instant submittedAt) {
        attempt.setStatus(Submission.SUBMITTED);
        attempt.setSubmittedAt(submittedAt);
        submissions.saveAndFlush(attempt);
        if (!assignment.isProctoringEnabled()) {
            return;
        }
        int violations = attempt.getViolationCount();
        if (violations < FAIL_THRESHOLD) {
            return;
        }
        TestBlock block = blocks.findForUpdate(attempt.getStudentId(), assignment.getId())
                .orElseGet(() -> new TestBlock(attempt.getStudentId(), assignment.getId()));
        block.setViolationCount(block.getViolationCount() + violations);
        block.setFailedAttempts(block.getFailedAttempts() + 1);
        if (block.getFailedAttempts() >= FAILED_ATTEMPTS_BEFORE_BLOCK) {
            block.setBlockedUntil(Instant.now().plus(BLOCK_LENGTH));
            log.info("Student {} blocked from test {} until {}", attempt.getStudentId(), assignment.getId(),
                    block.getBlockedUntil());
        }
        blocks.save(block);
    }

    private void requireStudentAccess(AuthUser user, Assignment assignment) {
        if (access.canManage(user, assignment) && !access.isEnrolled(assignment.getCourseId())) {
            throw ApiException.badRequest("Teachers cannot submit to their own assignments");
        }
    }

    private static void applyAnswer(Submission submission, Assignment assignment, AuthUser user, SubmitRequest request) {
        String content = blankToNull(request.content());
        // An omitted fileKey keeps the file already attached (the app never sees its key); "" removes it.
        String fileKey = request.fileKey() == null ? submission.getFileKey() : blankToNull(request.fileKey());
        String link = blankToNull(request.linkUrl());
        if (fileKey != null && (!fileKey.startsWith(AssignmentService.UploadPrefixes.answers(assignment.getId(), user.id()))
                || fileKey.contains(".."))) {
            throw ApiException.badRequest("fileKey must be a file you uploaded for this assignment");
        }
        if (link != null && !Views.isHttpUrl(link)) {
            throw ApiException.badRequest("linkUrl must be an http(s) link");
        }
        boolean externalForm = Views.isHttpUrl(assignment.getAttachmentUrl()) && assignment.isTest();
        if (content == null && fileKey == null && link == null && !externalForm) {
            throw ApiException.badRequest("Add an answer, a file or a link");
        }
        submission.setContent(content);
        submission.setFileKey(fileKey);
        submission.setLinkUrl(link);
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
