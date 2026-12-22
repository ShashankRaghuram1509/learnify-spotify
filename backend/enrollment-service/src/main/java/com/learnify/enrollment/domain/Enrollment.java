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
import lombok.Setter;

@Getter
@Setter
@Entity
@Table(name = "enrollments")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Enrollment extends BaseEntity {

    public static final String FREE = "free";
    public static final String SUBSCRIPTION = "subscription";
    public static final String PURCHASE = "purchase";

    @Column(name = "student_id", nullable = false)
    private UUID studentId;

    @Column(name = "student_name", length = 200)
    private String studentName;

    @Column(name = "course_id", nullable = false)
    private UUID courseId;

    @Column(name = "course_title", nullable = false, length = 200)
    private String courseTitle;

    @Column(name = "teacher_name", length = 200)
    private String teacherName;

    /** Percentage of the course's lessons completed (0-100). */
    @Column(nullable = false)
    private int progress;

    /** +10 for each test graded above 75%, once per test. */
    @Column(name = "test_progress_bonus", nullable = false)
    private int testProgressBonus;

    @Column(name = "video_minutes_watched", nullable = false)
    private int videoMinutesWatched;

    /** How the student got access: free, subscription or purchase. */
    @Column(nullable = false, length = 20)
    private String source;

    @Column(name = "completed_at")
    private Instant completedAt;

    /** Lesson progress plus test bonus, capped at 100. A certificate is issued when it reaches 100. */
    public int combinedProgress() {
        return Math.min(100, progress + testProgressBonus);
    }
}
