package com.learnify.enrollment.domain;

import com.learnify.common.persistence.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** A lesson a student marked as completed. Rows are written with {@link LessonProgressRepository#insertIfAbsent}. */
@Getter
@Entity
@Table(name = "lesson_progress")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class LessonProgress extends BaseEntity {

    @Column(name = "enrollment_id", nullable = false)
    private UUID enrollmentId;

    @Column(name = "lesson_id", nullable = false)
    private UUID lessonId;

    @Column(name = "completed_at", nullable = false)
    private Instant completedAt;
}
