package com.learnify.assessment.service;

import com.learnify.assessment.domain.Assignment;
import com.learnify.assessment.domain.AssignmentRepository;
import com.learnify.common.client.CourseClient;
import com.learnify.common.client.CourseSummary;
import com.learnify.common.client.EnrollmentClient;
import com.learnify.common.security.AuthUser;
import com.learnify.common.web.ApiException;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/** Teachers manage assignments of courses they teach; students see those of courses they are enrolled in. */
@Component
@RequiredArgsConstructor
public class AssessmentAccess {

    private final AssignmentRepository assignments;
    private final CourseClient courseClient;
    private final EnrollmentClient enrollmentClient;

    public Assignment requireAssignment(UUID id) {
        return assignments.findById(id).orElseThrow(() -> ApiException.notFound("Assignment not found"));
    }

    /** The course, if the user may create or change its assignments. */
    public CourseSummary requireTeachableCourse(AuthUser user, UUID courseId) {
        CourseSummary course = courseClient.findSummary(courseId).orElseThrow(() -> ApiException.notFound("Course not found"));
        if (!user.isAdmin() && !(user.isTeacher() && user.id().equals(course.teacherId()))) {
            throw ApiException.forbidden("Only the course's teacher or an admin can manage its assignments");
        }
        return course;
    }

    public boolean canManage(AuthUser user, Assignment assignment) {
        return user.isAdmin() || assignment.getTeacherId().equals(user.id());
    }

    public Assignment requireManageable(AuthUser user, UUID assignmentId) {
        Assignment assignment = requireAssignment(assignmentId);
        if (!canManage(user, assignment)) {
            throw ApiException.forbidden("Only the course's teacher or an admin can do this");
        }
        return assignment;
    }

    /** Teachers and admins may view; students must be enrolled in the course and the assignment published. */
    public Assignment requireViewable(AuthUser user, UUID assignmentId) {
        Assignment assignment = requireAssignment(assignmentId);
        if (canManage(user, assignment)) {
            return assignment;
        }
        if (!assignment.isPublished()) {
            throw ApiException.notFound("Assignment not found");
        }
        enrollmentClient.requireAccess(assignment.getCourseId(), "Enroll in this course to see its assignments");
        return assignment;
    }

    public boolean teaches(AuthUser user, UUID courseId) {
        return user.isTeacher() && courseClient.findSummary(courseId).filter(c -> user.id().equals(c.teacherId())).isPresent();
    }

    public boolean isEnrolled(UUID courseId) {
        return enrollmentClient.isEnrolled(courseId);
    }
}
