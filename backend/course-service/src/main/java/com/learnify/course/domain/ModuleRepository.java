package com.learnify.course.domain;

import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ModuleRepository extends JpaRepository<CourseModule, UUID> {

    Optional<CourseModule> findByIdAndCourse_Id(UUID moduleId, UUID courseId);
}
