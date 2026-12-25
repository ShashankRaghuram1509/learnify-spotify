package com.learnify.common.client;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import java.time.Instant;
import java.util.UUID;

@JsonIgnoreProperties(ignoreUnknown = true)
public record EnrollmentSummary(
        UUID id,
        UUID studentId,
        UUID courseId,
        String courseTitle,
        int progress,
        int testProgressBonus,
        int combinedProgress,
        Instant enrolledAt,
        Instant completedAt) {
}
