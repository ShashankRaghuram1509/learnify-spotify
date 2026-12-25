package com.learnify.communication.domain;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface LiveSessionRepository extends JpaRepository<LiveSession, UUID> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT s FROM LiveSession s WHERE s.id = :id")
    Optional<LiveSession> findForUpdate(@Param("id") UUID id);

    @Query("""
            SELECT s FROM LiveSession s WHERE (s.studentId = :userId OR s.teacherId = :userId)
            AND s.status IN ('requested', 'scheduled') ORDER BY s.startsAt""")
    List<LiveSession> findOpen(@Param("userId") UUID userId, Limit limit);

    @Query("""
            SELECT s FROM LiveSession s WHERE (s.studentId = :userId OR s.teacherId = :userId)
            AND s.status IN ('completed', 'cancelled') ORDER BY s.startsAt DESC""")
    List<LiveSession> findPast(@Param("userId") UUID userId, Limit limit);

    /** Scheduled sessions of either person that overlap the given time. */
    @Query(value = """
            SELECT COUNT(*) FROM live_sessions s
            WHERE s.status = 'scheduled' AND s.id <> :excludeId
              AND (s.teacher_id = :teacherId OR s.student_id = :studentId)
              AND s.starts_at < :endsAt AND s.starts_at + make_interval(mins => s.duration_minutes) > :startsAt""",
            nativeQuery = true)
    long countOverlapping(@Param("excludeId") UUID excludeId, @Param("teacherId") UUID teacherId,
                          @Param("studentId") UUID studentId, @Param("startsAt") Instant startsAt,
                          @Param("endsAt") Instant endsAt);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT s FROM LiveSession s WHERE s.status = 'scheduled' AND s.remindedAt IS NULL AND s.startsAt <= :until")
    List<LiveSession> findDueForReminder(@Param("until") Instant until);

    /** Finished calls become completed; requests nobody answered in time are closed. */
    @Modifying
    @Query(value = """
            UPDATE live_sessions SET status = CASE WHEN status = 'scheduled' THEN 'completed' ELSE 'cancelled' END,
                   cancel_reason = CASE WHEN status = 'requested' THEN 'The request was not confirmed in time' END,
                   updated_at = now()
            WHERE status IN ('requested', 'scheduled')
              AND starts_at + make_interval(mins => duration_minutes) < now()""", nativeQuery = true)
    int closeFinished();
}
