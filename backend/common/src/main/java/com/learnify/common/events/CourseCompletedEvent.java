package com.learnify.common.events;

import java.time.Instant;
import java.util.UUID;

/**
 * A student reached 100% on a course and a certificate was issued.
 */
public record CourseCompletedEvent(
        UUID eventId,
        UUID enrollmentId,
        UUID studentId,
        String studentName,
        UUID courseId,
        String courseTitle,
        UUID certificateId,
        String certificateNumber,
        Instant completedAt) {
}
