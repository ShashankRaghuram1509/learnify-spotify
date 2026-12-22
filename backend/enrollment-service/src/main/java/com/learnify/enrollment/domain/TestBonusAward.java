package com.learnify.enrollment.domain;

import com.learnify.common.persistence.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** The progress bonus awarded for a test graded above 75%; at most one per test and enrollment. */
@Getter
@Entity
@Table(name = "test_bonus_awards")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class TestBonusAward extends BaseEntity {

    @Column(name = "enrollment_id", nullable = false)
    private UUID enrollmentId;

    @Column(name = "assignment_id", nullable = false)
    private UUID assignmentId;

    @Column(name = "submission_id", nullable = false)
    private UUID submissionId;

    @Column(nullable = false)
    private int bonus;
}
