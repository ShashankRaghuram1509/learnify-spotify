package com.learnify.enrollment.web;

import com.learnify.common.client.EnrollmentClient.CourseAccessStatus;
import com.learnify.common.client.TeachingStudent;
import com.learnify.common.security.AuthUser;
import com.learnify.common.web.ApiException;
import com.learnify.enrollment.service.EnrollmentService;
import com.learnify.enrollment.web.EnrollmentDtos.CourseEnrollmentStats;
import com.learnify.enrollment.web.EnrollmentDtos.EnrollRequest;
import com.learnify.enrollment.web.EnrollmentDtos.EnrollmentDetail;
import com.learnify.enrollment.web.EnrollmentDtos.EnrollmentView;
import com.learnify.enrollment.web.EnrollmentDtos.PlatformEnrollmentStats;
import com.learnify.enrollment.web.EnrollmentDtos.StudentProgress;
import com.learnify.enrollment.web.EnrollmentDtos.WatchRequest;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/enrollments")
@RequiredArgsConstructor
public class EnrollmentController {

    private final EnrollmentService enrollmentService;

    @PostMapping
    public EnrollmentView enroll(AuthUser user, @Valid @RequestBody EnrollRequest request) {
        return enrollmentService.enroll(user, request.courseId());
    }

    @GetMapping("/me")
    public List<EnrollmentView> mine(AuthUser user) {
        return enrollmentService.mine(user);
    }

    /** Used by other services before they show course content. */
    @GetMapping("/me/courses/{courseId}/access")
    public CourseAccessStatus access(AuthUser user, @PathVariable UUID courseId) {
        return enrollmentService.access(user, courseId);
    }

    /** 404 when the caller is not enrolled. */
    @GetMapping("/me/courses/{courseId}")
    public EnrollmentDetail detail(AuthUser user, @PathVariable UUID courseId) {
        return enrollmentService.detail(user, courseId);
    }

    @PostMapping("/me/courses/{courseId}/lessons/{lessonId}/complete")
    public EnrollmentDetail completeLesson(AuthUser user, @PathVariable UUID courseId, @PathVariable UUID lessonId) {
        return enrollmentService.completeLesson(user, courseId, lessonId);
    }

    @DeleteMapping("/me/courses/{courseId}/lessons/{lessonId}/complete")
    public EnrollmentDetail uncompleteLesson(AuthUser user, @PathVariable UUID courseId, @PathVariable UUID lessonId) {
        return enrollmentService.uncompleteLesson(user, courseId, lessonId);
    }

    /** The app reports watched video time in small increments (at most 30 minutes per call). */
    @PostMapping("/me/courses/{courseId}/watch")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void watch(AuthUser user, @PathVariable UUID courseId, @Valid @RequestBody WatchRequest request) {
        enrollmentService.recordWatch(user, courseId, request.minutes());
    }

    @GetMapping("/courses/{courseId}/students")
    @PreAuthorize("hasAnyRole('teacher','admin')")
    public List<StudentProgress> students(AuthUser user, @PathVariable UUID courseId) {
        return enrollmentService.students(user, courseId);
    }

    @GetMapping("/teaching/students")
    @PreAuthorize("hasRole('teacher')")
    public List<TeachingStudent> teachingStudents(AuthUser user) {
        return enrollmentService.teachingStudents(user);
    }

    @GetMapping("/platform-stats")
    @PreAuthorize("hasRole('admin')")
    public PlatformEnrollmentStats platformStats(@RequestParam(defaultValue = "30") int days) {
        return enrollmentService.platformStats(Math.max(1, Math.min(days, 365)));
    }

    @GetMapping("/stats")
    @PreAuthorize("hasAnyRole('teacher','admin')")
    public List<CourseEnrollmentStats> stats(AuthUser user, @RequestParam Set<UUID> courseIds) {
        if (courseIds.size() > 200) {
            throw ApiException.badRequest("At most 200 course ids");
        }
        return enrollmentService.stats(user, courseIds);
    }
}
