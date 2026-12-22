package com.learnify.course.web;

import com.learnify.common.security.AuthUser;
import com.learnify.course.service.CurriculumService;
import com.learnify.course.web.CourseDtos.CourseContent;
import com.learnify.course.web.CourseDtos.LessonRequest;
import com.learnify.course.web.CourseDtos.ModuleRequest;
import com.learnify.course.web.CourseDtos.ResourceRequest;
import jakarta.validation.Valid;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Curriculum editing. Every endpoint returns the course's full content after the change. */
@RestController
@RequestMapping("/api/courses/{courseId}")
@RequiredArgsConstructor
@PreAuthorize("hasAnyRole('teacher','admin')")
public class CurriculumController {

    private final CurriculumService curriculum;

    @PostMapping("/modules")
    public CourseContent addModule(AuthUser user, @PathVariable UUID courseId, @Valid @RequestBody ModuleRequest request) {
        return curriculum.addModule(user, courseId, request);
    }

    @PutMapping("/modules/{moduleId}")
    public CourseContent updateModule(AuthUser user, @PathVariable UUID courseId, @PathVariable UUID moduleId,
                                      @Valid @RequestBody ModuleRequest request) {
        return curriculum.updateModule(user, courseId, moduleId, request);
    }

    @DeleteMapping("/modules/{moduleId}")
    public CourseContent deleteModule(AuthUser user, @PathVariable UUID courseId, @PathVariable UUID moduleId) {
        return curriculum.deleteModule(user, courseId, moduleId);
    }

    @PostMapping("/modules/{moduleId}/lessons")
    public CourseContent addLesson(AuthUser user, @PathVariable UUID courseId, @PathVariable UUID moduleId,
                                   @Valid @RequestBody LessonRequest request) {
        return curriculum.addLesson(user, courseId, moduleId, request);
    }

    @PutMapping("/lessons/{lessonId}")
    public CourseContent updateLesson(AuthUser user, @PathVariable UUID courseId, @PathVariable UUID lessonId,
                                      @Valid @RequestBody LessonRequest request) {
        return curriculum.updateLesson(user, courseId, lessonId, request);
    }

    @DeleteMapping("/lessons/{lessonId}")
    public CourseContent deleteLesson(AuthUser user, @PathVariable UUID courseId, @PathVariable UUID lessonId) {
        return curriculum.deleteLesson(user, courseId, lessonId);
    }

    @PostMapping("/resources")
    public CourseContent addResource(AuthUser user, @PathVariable UUID courseId, @Valid @RequestBody ResourceRequest request) {
        return curriculum.addResource(user, courseId, request);
    }

    @PutMapping("/resources/{resourceId}")
    public CourseContent updateResource(AuthUser user, @PathVariable UUID courseId, @PathVariable UUID resourceId,
                                        @Valid @RequestBody ResourceRequest request) {
        return curriculum.updateResource(user, courseId, resourceId, request);
    }

    @DeleteMapping("/resources/{resourceId}")
    public CourseContent deleteResource(AuthUser user, @PathVariable UUID courseId, @PathVariable UUID resourceId) {
        return curriculum.deleteResource(user, courseId, resourceId);
    }
}
