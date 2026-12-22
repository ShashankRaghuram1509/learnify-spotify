package com.learnify.assessment.domain;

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
@Table(name = "assignments")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Assignment extends BaseEntity {

    public static final String ASSIGNMENT = "assignment";
    public static final String TEST = "test";

    @Column(name = "course_id", nullable = false)
    private UUID courseId;

    @Column(name = "course_title", length = 200)
    private String courseTitle;

    @Column(name = "teacher_id", nullable = false)
    private UUID teacherId;

    @Column(nullable = false, length = 200)
    private String title;

    private String description;

    /** assignment or test. */
    @Column(nullable = false, length = 20)
    private String type;

    @Column(name = "due_date")
    private Instant dueDate;

    @Column(name = "total_marks", nullable = false)
    private int totalMarks;

    /** Time limit of a test attempt. */
    @Column(name = "duration_minutes")
    private Integer durationMinutes;

    /** An http(s) link (for example a Google Form) or the S3 key of a file the teacher uploaded. */
    @Column(name = "attachment_url")
    private String attachmentUrl;

    @Column(name = "allow_late_submission", nullable = false)
    private boolean allowLateSubmission;

    @Column(name = "proctoring_enabled", nullable = false)
    private boolean proctoringEnabled;

    /** Attempts allowed for a test; null means unlimited. */
    @Column(name = "max_attempts")
    private Integer maxAttempts;

    @Column(nullable = false)
    private boolean published = true;

    public Assignment(UUID courseId, String courseTitle, UUID teacherId) {
        this.courseId = courseId;
        this.courseTitle = courseTitle;
        this.teacherId = teacherId;
    }

    public boolean isTest() {
        return TEST.equals(type);
    }
}
