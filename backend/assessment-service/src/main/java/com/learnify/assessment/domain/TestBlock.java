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

/**
 * Proctoring record of a student on one test (the original "proctoring_violations" table): an attempt that ends
 * with 10 or more violations is a failed attempt; the third failed attempt blocks the test for 10 days.
 */
@Getter
@Setter
@Entity
@Table(name = "test_blocks")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class TestBlock extends BaseEntity {

    @Column(name = "student_id", nullable = false)
    private UUID studentId;

    @Column(name = "assignment_id", nullable = false)
    private UUID assignmentId;

    @Column(name = "violation_count", nullable = false)
    private int violationCount;

    @Column(name = "failed_attempts", nullable = false)
    private int failedAttempts;

    @Column(name = "blocked_until")
    private Instant blockedUntil;

    public TestBlock(UUID studentId, UUID assignmentId) {
        this.studentId = studentId;
        this.assignmentId = assignmentId;
    }

    public boolean isBlocked(Instant now) {
        return blockedUntil != null && blockedUntil.isAfter(now);
    }
}
