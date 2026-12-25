package com.learnify.course.service;

import com.learnify.common.client.EnrollmentClient;
import com.learnify.common.security.AuthUser;
import com.learnify.common.web.ApiException;
import com.learnify.course.domain.Course;
import com.learnify.course.domain.CourseRepository;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * Who may see or change a course: its teacher and admins edit it; enrolled students (checked with
 * enrollment-service) see its content.
 */
@Component
@RequiredArgsConstructor
public class CourseAccess {

    private final CourseRepository courses;
    private final EnrollmentClient enrollmentClient;

    public Course requireCourse(UUID courseId) {
        return courses.findById(courseId).orElseThrow(() -> ApiException.notFound("Course not found"));
    }

    public Course requireEditable(AuthUser user, UUID courseId) {
        Course course = requireCourse(courseId);
        if (!canEdit(user, course)) {
            throw ApiException.forbidden("Only the course's teacher or an admin can change this course");
        }
        return course;
    }

    public boolean canEdit(AuthUser user, Course course) {
        return user.isAdmin() || (user.isTeacher() && course.isOwnedBy(user.id()));
    }

    public void requireContentAccess(AuthUser user, Course course) {
        if (!user.isAdmin() && !course.isOwnedBy(user.id())) {
            enrollmentClient.requireAccess(course.getId(), "Enroll in this course to see its lessons");
        }
    }

    public boolean isEnrolled(UUID courseId) {
        return enrollmentClient.isEnrolled(courseId);
    }
}
