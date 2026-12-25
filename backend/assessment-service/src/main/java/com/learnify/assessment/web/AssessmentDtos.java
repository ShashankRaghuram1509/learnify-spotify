package com.learnify.assessment.web;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class AssessmentDtos {

    private AssessmentDtos() {
    }

    /**
     * Create or update an assignment. attachmentUrl is an http(s) link or a key from POST /uploads; on update,
     * omitting it keeps the current attachment and "" removes it.
     */
    public record AssignmentRequest(
            @NotNull UUID courseId,
            @NotBlank @Size(max = 200) String title,
            @Size(max = 20000) String description,
            @NotBlank @Pattern(regexp = "assignment|test", message = "must be assignment or test") String type,
            Instant dueDate,
            @NotNull @Min(1) @Max(1000) Integer totalMarks,
            @Min(1) @Max(600) Integer durationMinutes,
            @Size(max = 2048) String attachmentUrl,
            boolean allowLateSubmission,
            boolean proctoringEnabled,
            @Min(1) @Max(20) Integer maxAttempts,
            Boolean published) {
    }

    public record AssignmentView(
            UUID id,
            UUID courseId,
            String courseTitle,
            UUID teacherId,
            String title,
            String description,
            String type,
            Instant dueDate,
            int totalMarks,
            Integer durationMinutes,
            /* An http(s) link; uploaded files are fetched with GET /api/assignments/{id}/attachment. */
            String attachmentLink,
            boolean hasAttachmentFile,
            boolean allowLateSubmission,
            boolean proctoringEnabled,
            Integer maxAttempts,
            boolean published,
            Instant createdAt,
            /* True for a test the student has not started: its description and attachment are withheld. */
            boolean contentLocked) {
    }

    public record SubmissionView(
            UUID id,
            UUID assignmentId,
            UUID studentId,
            String studentName,
            int attemptNumber,
            String status,
            String content,
            boolean hasFile,
            String linkUrl,
            Instant startedAt,
            Instant submittedAt,
            Instant deadlineAt,
            boolean late,
            int violationCount,
            Integer marksObtained,
            int totalMarks,
            String feedback,
            Instant gradedAt) {
    }

    /** An assignment as a student sees it, with their latest attempt. */
    public record StudentAssignment(AssignmentView assignment, SubmissionView latestSubmission, int attemptsUsed,
                                    Instant blockedUntil) {
    }

    public record TeacherAssignment(AssignmentView assignment, long submissions, long pendingGrading) {
    }

    /** fileKey: a key from POST /api/assignments/uploads; omit it to keep the current file, "" to remove it. */
    public record SubmitRequest(
            @Size(max = 50000) String content,
            @Size(max = 512) String fileKey,
            @Size(max = 2048) String linkUrl) {
    }

    public record StudentPerformance(UUID studentId, String studentName, long submitted, long graded, Double averagePercent,
                                     long testAttempts, long testsFailedByProctoring, long violations,
                                     Instant blockedUntil) {
    }

    public record MyPerformance(long submitted, long graded, Double averagePercent, long tests, List<GradePoint> grades) {
    }

    public record GradePoint(UUID assignmentId, String title, String type, String courseTitle, int marks, int totalMarks,
                             Instant gradedAt) {
    }

    public record PlatformAssessmentStats(long assignments, long tests, long submissions, long waitingForGrade,
                                          Double averagePercent, long blockedStudents) {
    }

    public record GradeRequest(@NotNull @Min(0) Integer marksObtained, @Size(max = 5000) String feedback) {
    }

    public record ProctoringEventRequest(
            @NotBlank @Pattern(regexp = "tab_switch|window_blur|copy|paste|fullscreen_exit|app_background|screenshot",
                    message = "unknown event type") String eventType,
            @Size(max = 500) String details) {
    }

    public record ProctoringResult(int violationCount, int failThreshold) {
    }

    public record ProctoringEventView(String eventType, String details, Instant occurredAt) {
    }

    public record SubmissionDetail(SubmissionView submission, AssignmentView assignment, List<ProctoringEventView> events) {
    }

    /** kind: answer (a student's file, needs assignmentId) or attachment (a teacher's file, needs courseId). */
    public record UploadRequest(
            @NotBlank @Size(max = 200) String fileName,
            @NotBlank @Pattern(regexp = "[\\w.+-]+/[\\w.+-]+", message = "must be a MIME type") String contentType,
            @NotBlank @Pattern(regexp = "answer|attachment", message = "must be answer or attachment") String kind,
            UUID assignmentId,
            UUID courseId,
            @NotNull Long sizeBytes) {
    }

    public record DownloadLink(String url) {
    }
}
