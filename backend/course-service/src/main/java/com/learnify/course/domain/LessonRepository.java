package com.learnify.course.domain;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface LessonRepository extends JpaRepository<Lesson, UUID> {

    Optional<Lesson> findByIdAndModule_Course_Id(UUID lessonId, UUID courseId);

    @Query("""
            SELECT m.course.id AS courseId, COUNT(l) AS lessons, COALESCE(SUM(l.durationMinutes), 0) AS minutes
            FROM Lesson l JOIN l.module m WHERE m.course.id IN :courseIds GROUP BY m.course.id""")
    List<LessonStats> statsFor(@Param("courseIds") Collection<UUID> courseIds);

    @Query("""
            SELECT m.course.id AS courseId, l.id AS lessonId FROM Lesson l JOIN l.module m
            WHERE m.course.id IN :courseIds ORDER BY m.position, l.position""")
    List<CourseLesson> lessonIdsFor(@Param("courseIds") Collection<UUID> courseIds);

    interface LessonStats {
        UUID getCourseId();

        long getLessons();

        long getMinutes();
    }

    interface CourseLesson {
        UUID getCourseId();

        UUID getLessonId();
    }
}
