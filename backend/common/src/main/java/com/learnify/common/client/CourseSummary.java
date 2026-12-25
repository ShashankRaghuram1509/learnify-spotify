package com.learnify.common.client;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

/**
 * The parts of a course other services need: ownership, pricing, visibility and the current lesson ids.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record CourseSummary(
        UUID id,
        String title,
        UUID teacherId,
        String teacherName,
        boolean premium,
        BigDecimal price,
        String thumbnailUrl,
        List<UUID> lessonIds,
        boolean published) {

    /** A premium course with a price needs a subscription or a purchase. */
    public boolean requiresAccess() {
        return premium && price != null && price.signum() > 0;
    }

    public int lessonCount() {
        return lessonIds == null ? 0 : lessonIds.size();
    }
}
