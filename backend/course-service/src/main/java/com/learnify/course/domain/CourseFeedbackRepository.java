package com.learnify.course.domain;

import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CourseFeedbackRepository extends JpaRepository<CourseFeedback, UUID> {

    @EntityGraph(attributePaths = "course")
    @Query("SELECT f FROM CourseFeedback f")
    Page<CourseFeedback> findAllWithCourse(Pageable pageable);

    @EntityGraph(attributePaths = "course")
    @Query("SELECT f FROM CourseFeedback f WHERE f.course.teacherId = :teacherId")
    Page<CourseFeedback> findForTeacher(@Param("teacherId") UUID teacherId, Pageable pageable);

    @EntityGraph(attributePaths = "course")
    @Query("SELECT f FROM CourseFeedback f WHERE f.course.id = :courseId")
    Page<CourseFeedback> findForCourse(@Param("courseId") UUID courseId, Pageable pageable);
}
