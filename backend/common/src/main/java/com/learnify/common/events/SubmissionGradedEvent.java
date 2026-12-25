package com.learnify.common.events;

import java.time.Instant;
import java.util.UUID;

/**
 * A teacher graded (or re-graded) an assignment or test submission.
 */
public record SubmissionGradedEvent(
        UUID eventId,
        UUID submissionId,
        UUID assignmentId,
        UUID courseId,
        UUID studentId,
        String assignmentType,
        String assignmentTitle,
        int marksObtained,
        int totalMarks,
        Instant gradedAt) {

    public double percentage() {
        return totalMarks <= 0 ? 0 : (marksObtained * 100.0) / totalMarks;
    }
}
