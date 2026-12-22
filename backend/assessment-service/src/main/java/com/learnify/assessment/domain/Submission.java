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
@Table(name = "submissions")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Submission extends BaseEntity {

    public static final String IN_PROGRESS = "in_progress";
    public static final String SUBMITTED = "submitted";
    public static final String GRADED = "graded";

    @Column(name = "assignment_id", nullable = false)
    private UUID assignmentId;

    @Column(name = "student_id", nullable = false)
    private UUID studentId;

    @Column(name = "student_name", length = 200)
    private String studentName;

    @Column(name = "attempt_number", nullable = false)
    private int attemptNumber;

    @Column(nullable = false, length = 20)
    private String status;

    private String content;

    @Column(name = "file_key")
    private String fileKey;

    @Column(name = "link_url")
    private String linkUrl;

    @Column(name = "started_at")
    private Instant startedAt;

    @Column(name = "submitted_at")
    private Instant submittedAt;

    /** End of the test's time limit. */
    @Column(name = "deadline_at")
    private Instant deadlineAt;

    @Column(nullable = false)
    private boolean late;

    @Column(name = "violation_count", nullable = false)
    private int violationCount;

    @Column(name = "marks_obtained")
    private Integer marksObtained;

    private String feedback;

    @Column(name = "graded_by")
    private UUID gradedBy;

    @Column(name = "graded_at")
    private Instant gradedAt;

    public Submission(UUID assignmentId, UUID studentId, String studentName, int attemptNumber, String status) {
        this.assignmentId = assignmentId;
        this.studentId = studentId;
        this.studentName = studentName;
        this.attemptNumber = attemptNumber;
        this.status = status;
    }

    public boolean isInProgress() {
        return IN_PROGRESS.equals(status);
    }
}
