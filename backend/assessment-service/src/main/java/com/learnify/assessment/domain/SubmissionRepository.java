package com.learnify.assessment.domain;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.springframework.data.domain.Limit;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SubmissionRepository extends JpaRepository<Submission, UUID> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT s FROM Submission s WHERE s.id = :id")
    Optional<Submission> findForUpdate(@Param("id") UUID id);

    List<Submission> findByAssignmentIdAndStudentIdOrderByAttemptNumberDesc(UUID assignmentId, UUID studentId);

    @Query("SELECT s.id FROM Submission s WHERE s.assignmentId = :assignmentId AND s.studentId = :studentId ORDER BY s.attemptNumber DESC")
    List<UUID> findIds(@Param("assignmentId") UUID assignmentId, @Param("studentId") UUID studentId, Limit limit);

    @Query("""
            SELECT s.id FROM Submission s WHERE s.assignmentId = :assignmentId AND s.studentId = :studentId
            AND s.status = 'in_progress' AND s.deadlineAt < :cutoff""")
    List<UUID> findExpiredAttemptsOf(@Param("assignmentId") UUID assignmentId, @Param("studentId") UUID studentId,
                                     @Param("cutoff") Instant cutoff);

    @Query("SELECT DISTINCT s.assignmentId FROM Submission s WHERE s.studentId = :studentId AND s.assignmentId IN :assignmentIds")
    Set<UUID> findStarted(@Param("studentId") UUID studentId, @Param("assignmentIds") Collection<UUID> assignmentIds);

    List<Submission> findByStudentIdAndAssignmentIdIn(UUID studentId, Collection<UUID> assignmentIds);

    List<Submission> findByAssignmentIdOrderBySubmittedAtDescCreatedAtDesc(UUID assignmentId);

    @Query("""
            SELECT s.assignmentId AS assignmentId, COUNT(s) AS submissions,
                   SUM(CASE WHEN s.status = 'submitted' THEN 1 ELSE 0 END) AS pendingGrading
            FROM Submission s WHERE s.assignmentId IN :assignmentIds AND s.status <> 'in_progress'
            GROUP BY s.assignmentId""")
    List<SubmissionCounts> countsFor(@Param("assignmentIds") Collection<UUID> assignmentIds);

    /** Test attempts whose time ran out more than the grace period ago without being submitted. */
    @Query("SELECT s.id FROM Submission s WHERE s.status = 'in_progress' AND s.deadlineAt < :cutoff ORDER BY s.deadlineAt")
    List<UUID> findExpiredAttempts(@Param("cutoff") Instant cutoff, Pageable pageable);

    @Modifying
    @Query("UPDATE Submission s SET s.violationCount = s.violationCount + 1 WHERE s.id = :id AND s.status = 'in_progress'")
    int incrementViolations(@Param("id") UUID id);

    interface SubmissionCounts {
        UUID getAssignmentId();

        long getSubmissions();

        long getPendingGrading();
    }
}
