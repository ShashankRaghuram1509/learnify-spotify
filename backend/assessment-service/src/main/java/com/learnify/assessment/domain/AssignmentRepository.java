package com.learnify.assessment.domain;

import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AssignmentRepository extends JpaRepository<Assignment, UUID> {

    @Query("""
            SELECT a FROM Assignment a WHERE a.courseId IN :courseIds AND a.published = true
            ORDER BY CASE WHEN a.dueDate IS NULL THEN 1 ELSE 0 END, a.dueDate, a.createdAt""")
    List<Assignment> findPublishedForCourses(@Param("courseIds") Collection<UUID> courseIds);

    List<Assignment> findByCourseIdOrderByCreatedAtDesc(UUID courseId);

    List<Assignment> findByTeacherIdOrderByCreatedAtDesc(UUID teacherId);

    List<Assignment> findAllByOrderByCreatedAtDesc(Limit limit);
}
