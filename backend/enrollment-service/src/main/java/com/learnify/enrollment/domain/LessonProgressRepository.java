package com.learnify.enrollment.domain;

import java.util.Set;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface LessonProgressRepository extends JpaRepository<LessonProgress, UUID> {

    @Query("SELECT p.lessonId FROM LessonProgress p WHERE p.enrollmentId = :enrollmentId")
    Set<UUID> findLessonIds(@Param("enrollmentId") UUID enrollmentId);

    @Modifying
    @Query(value = """
            INSERT INTO lesson_progress (id, enrollment_id, lesson_id, completed_at, created_at, updated_at)
            VALUES (:id, :enrollmentId, :lessonId, now(), now(), now())
            ON CONFLICT (enrollment_id, lesson_id) DO NOTHING""", nativeQuery = true)
    int insertIfAbsent(@Param("id") UUID id, @Param("enrollmentId") UUID enrollmentId, @Param("lessonId") UUID lessonId);

    @Modifying
    @Query("DELETE FROM LessonProgress p WHERE p.enrollmentId = :enrollmentId AND p.lessonId = :lessonId")
    int deleteOne(@Param("enrollmentId") UUID enrollmentId, @Param("lessonId") UUID lessonId);
}
