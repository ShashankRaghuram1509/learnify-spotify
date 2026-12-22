package com.learnify.enrollment.domain;

import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TestBonusAwardRepository extends JpaRepository<TestBonusAward, UUID> {

    /** Records the bonus for a test unless it was already awarded; returns 1 when a row was inserted. */
    @Modifying
    @Query(value = """
            INSERT INTO test_bonus_awards (id, enrollment_id, assignment_id, submission_id, bonus, created_at, updated_at)
            VALUES (:id, :enrollmentId, :assignmentId, :submissionId, :bonus, now(), now())
            ON CONFLICT (enrollment_id, assignment_id) DO NOTHING""", nativeQuery = true)
    int insertIfAbsent(@Param("id") UUID id, @Param("enrollmentId") UUID enrollmentId,
                       @Param("assignmentId") UUID assignmentId, @Param("submissionId") UUID submissionId,
                       @Param("bonus") int bonus);
}
