package com.learnify.course.service;

import com.learnify.common.security.AuthUser;
import com.learnify.common.web.ApiException;
import com.learnify.course.domain.Course;
import com.learnify.course.domain.CourseModule;
import com.learnify.course.domain.CourseResource;
import com.learnify.course.domain.CourseResourceRepository;
import com.learnify.course.domain.Lesson;
import com.learnify.course.domain.LessonRepository;
import com.learnify.course.domain.ModuleRepository;
import com.learnify.course.web.CourseDtos.CourseContent;
import com.learnify.course.web.CourseDtos.LessonRequest;
import com.learnify.course.web.CourseDtos.ModuleRequest;
import com.learnify.course.web.CourseDtos.ResourceRequest;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Modules, lessons and resources of a course. Every change returns the course's full curriculum so clients can
 * re-render without another request.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class CurriculumService {

    private final CourseAccess access;
    private final ModuleRepository modules;
    private final LessonRepository lessons;
    private final CourseResourceRepository resources;
    private final CourseViews views;
    private final MediaRefs media;

    public CourseContent addModule(AuthUser user, UUID courseId, ModuleRequest request) {
        Course course = access.requireEditable(user, courseId);
        int position = request.position() != null ? request.position()
                : course.getModules().stream().mapToInt(CourseModule::getPosition).max().orElse(-1) + 1;
        CourseModule module = new CourseModule(course, request.title().trim(), position);
        course.getModules().add(module);
        modules.save(module);
        return views.content(course, true);
    }

    public CourseContent updateModule(AuthUser user, UUID courseId, UUID moduleId, ModuleRequest request) {
        Course course = access.requireEditable(user, courseId);
        CourseModule module = requireModule(courseId, moduleId);
        module.setTitle(request.title().trim());
        if (request.position() != null) {
            module.setPosition(request.position());
        }
        return views.content(course, true);
    }

    public CourseContent deleteModule(AuthUser user, UUID courseId, UUID moduleId) {
        Course course = access.requireEditable(user, courseId);
        CourseModule module = requireModule(courseId, moduleId);
        course.getModules().remove(module);
        return views.content(course, true);
    }

    public CourseContent addLesson(AuthUser user, UUID courseId, UUID moduleId, LessonRequest request) {
        Course course = access.requireEditable(user, courseId);
        CourseModule module = requireModule(courseId, moduleId);
        int position = request.position() != null ? request.position()
                : module.getLessons().stream().mapToInt(Lesson::getPosition).max().orElse(-1) + 1;
        Lesson lesson = new Lesson(module, request.title().trim(), request.contentType(), position);
        apply(courseId, lesson, request);
        module.getLessons().add(lesson);
        lessons.save(lesson);
        return views.content(course, true);
    }

    public CourseContent updateLesson(AuthUser user, UUID courseId, UUID lessonId, LessonRequest request) {
        Course course = access.requireEditable(user, courseId);
        Lesson lesson = lessons.findByIdAndModule_Course_Id(lessonId, courseId)
                .orElseThrow(() -> ApiException.notFound("Lesson not found"));
        lesson.setTitle(request.title().trim());
        lesson.setContentType(request.contentType());
        if (request.position() != null) {
            lesson.setPosition(request.position());
        }
        apply(courseId, lesson, request);
        return views.content(course, true);
    }

    public CourseContent deleteLesson(AuthUser user, UUID courseId, UUID lessonId) {
        Course course = access.requireEditable(user, courseId);
        Lesson lesson = lessons.findByIdAndModule_Course_Id(lessonId, courseId)
                .orElseThrow(() -> ApiException.notFound("Lesson not found"));
        lesson.getModule().getLessons().remove(lesson);
        return views.content(course, true);
    }

    public CourseContent addResource(AuthUser user, UUID courseId, ResourceRequest request) {
        Course course = access.requireEditable(user, courseId);
        int position = (int) resources.countByCourseId(courseId);
        CourseResource resource = new CourseResource(courseId, request.title().trim(), request.resourceType(), position);
        apply(courseId, resource, request);
        resources.save(resource);
        return views.content(course, true);
    }

    public CourseContent updateResource(AuthUser user, UUID courseId, UUID resourceId, ResourceRequest request) {
        Course course = access.requireEditable(user, courseId);
        CourseResource resource = resources.findByIdAndCourseId(resourceId, courseId)
                .orElseThrow(() -> ApiException.notFound("Resource not found"));
        resource.setTitle(request.title().trim());
        resource.setResourceType(request.resourceType());
        apply(courseId, resource, request);
        resources.flush();
        return views.content(course, true);
    }

    public CourseContent deleteResource(AuthUser user, UUID courseId, UUID resourceId) {
        Course course = access.requireEditable(user, courseId);
        CourseResource resource = resources.findByIdAndCourseId(resourceId, courseId)
                .orElseThrow(() -> ApiException.notFound("Resource not found"));
        resources.delete(resource);
        resources.flush();
        return views.content(course, true);
    }

    private CourseModule requireModule(UUID courseId, UUID moduleId) {
        return modules.findByIdAndCourse_Id(moduleId, courseId)
                .orElseThrow(() -> ApiException.notFound("Module not found"));
    }

    private void apply(UUID courseId, Lesson lesson, LessonRequest request) {
        String url = blankToNull(request.contentUrl());
        String text = blankToNull(request.contentText());
        if (Lesson.TEXT.equals(request.contentType())) {
            if (text == null) {
                throw ApiException.badRequest("A text lesson needs contentText");
            }
        } else if (url == null) {
            throw ApiException.badRequest("A " + request.contentType() + " lesson needs contentUrl");
        }
        lesson.setContentUrl(media.requireCourseRef(courseId, url, "contentUrl"));
        lesson.setContentText(text);
        lesson.setDurationMinutes(request.durationMinutes());
    }

    private void apply(UUID courseId, CourseResource resource, ResourceRequest request) {
        String url = blankToNull(request.url());
        String fileKey = blankToNull(request.fileKey());
        if ((url == null) == (fileKey == null)) {
            throw ApiException.badRequest("Give either url or fileKey");
        }
        if (url != null && !MediaRefs.isHttpUrl(url)) {
            throw ApiException.badRequest("url must be an http(s) URL");
        }
        resource.setUrl(url);
        resource.setFileKey(media.requireCourseRef(courseId, fileKey, "fileKey"));
        resource.setDescription(blankToNull(request.description()));
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
