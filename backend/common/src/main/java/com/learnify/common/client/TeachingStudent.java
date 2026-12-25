package com.learnify.common.client;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * A student enrolled in at least one of the calling teacher's courses.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record TeachingStudent(UUID studentId, String studentName, int averageProgress, int videoMinutesWatched,
                              List<Course> courses) {

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record Course(UUID courseId, String courseTitle, int progress, int testProgressBonus, int combinedProgress,
                         int videoMinutesWatched, Instant enrolledAt, Instant completedAt) {
    }
}
