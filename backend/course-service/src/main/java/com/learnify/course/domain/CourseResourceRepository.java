package com.learnify.course.domain;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CourseResourceRepository extends JpaRepository<CourseResource, UUID> {

    List<CourseResource> findByCourseIdOrderByPositionAscCreatedAtAsc(UUID courseId);

    Optional<CourseResource> findByIdAndCourseId(UUID id, UUID courseId);

    long countByCourseId(UUID courseId);
}
