package com.learnify.assessment.web;

import com.learnify.assessment.service.AssessmentFiles;
import com.learnify.assessment.service.AssignmentService;
import com.learnify.assessment.service.PerformanceService;
import com.learnify.assessment.service.SubmissionService;
import com.learnify.assessment.web.AssessmentDtos.AssignmentRequest;
import com.learnify.assessment.web.AssessmentDtos.AssignmentView;
import com.learnify.assessment.web.AssessmentDtos.DownloadLink;
import com.learnify.assessment.web.AssessmentDtos.MyPerformance;
import com.learnify.assessment.web.AssessmentDtos.PlatformAssessmentStats;
import com.learnify.assessment.web.AssessmentDtos.StudentAssignment;
import com.learnify.assessment.web.AssessmentDtos.StudentPerformance;
import com.learnify.assessment.web.AssessmentDtos.SubmissionView;
import com.learnify.assessment.web.AssessmentDtos.SubmitRequest;
import com.learnify.assessment.web.AssessmentDtos.TeacherAssignment;
import com.learnify.assessment.web.AssessmentDtos.UploadRequest;
import com.learnify.common.security.AuthUser;
import com.learnify.common.storage.PresignedUpload;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/assignments")
@RequiredArgsConstructor
public class AssignmentController {

    private static final String TEACHER_OR_ADMIN = "hasAnyRole('teacher','admin')";

    private final AssignmentService assignmentService;
    private final SubmissionService submissionService;
    private final AssessmentFiles files;
    private final PerformanceService performance;

    /** Assignments and tests of the courses the student is enrolled in. */
    @GetMapping("/me")
    public List<StudentAssignment> mine(AuthUser user) {
        return assignmentService.mine(user);
    }

    /** The student's totals and latest grades. */
    @GetMapping("/me/performance")
    public MyPerformance myPerformance(AuthUser user) {
        return performance.mine(user.id());
    }

    @GetMapping("/teaching/performance")
    @PreAuthorize("hasRole('teacher')")
    public List<StudentPerformance> teachingPerformance(AuthUser user) {
        return performance.ofTeacher(user.id());
    }

    @GetMapping("/platform-stats")
    @PreAuthorize("hasRole('admin')")
    public PlatformAssessmentStats platformStats() {
        return performance.platform();
    }

    /** Lifts a proctoring block early. */
    @DeleteMapping("/{id}/blocks/{studentId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize(TEACHER_OR_ADMIN)
    public void unblock(AuthUser user, @PathVariable UUID id, @PathVariable UUID studentId) {
        submissionService.unblock(user, id, studentId);
    }

    @GetMapping("/teaching")
    @PreAuthorize(TEACHER_OR_ADMIN)
    public List<TeacherAssignment> teaching(AuthUser user) {
        return assignmentService.teaching(user);
    }

    @GetMapping
    public List<AssignmentView> forCourse(AuthUser user, @RequestParam UUID courseId) {
        return assignmentService.forCourse(user, courseId);
    }

    @GetMapping("/{id}")
    public AssignmentView get(AuthUser user, @PathVariable UUID id) {
        return assignmentService.get(user, id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize(TEACHER_OR_ADMIN)
    public AssignmentView create(AuthUser user, @Valid @RequestBody AssignmentRequest request) {
        return assignmentService.create(user, request);
    }

    @PutMapping("/{id}")
    @PreAuthorize(TEACHER_OR_ADMIN)
    public AssignmentView update(AuthUser user, @PathVariable UUID id, @Valid @RequestBody AssignmentRequest request) {
        return assignmentService.update(user, id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize(TEACHER_OR_ADMIN)
    public void delete(AuthUser user, @PathVariable UUID id) {
        assignmentService.delete(user, id);
    }

    @GetMapping("/{id}/attachment")
    public DownloadLink attachment(AuthUser user, @PathVariable UUID id) {
        return files.attachment(user, id);
    }

    /** Hand in (or replace, until graded) the answer to an assignment. */
    @PostMapping("/{id}/submit")
    public SubmissionView submit(AuthUser user, @PathVariable UUID id, @Valid @RequestBody SubmitRequest request) {
        return submissionService.submitAssignment(user, id, request);
    }

    /** Start a timed test attempt, or resume the one in progress. */
    @PostMapping("/{id}/attempts")
    public SubmissionView startAttempt(AuthUser user, @PathVariable UUID id) {
        return submissionService.startAttempt(user, id);
    }

    /** The caller's own submissions or attempts for this assignment, newest first. */
    @GetMapping("/{id}/submissions/me")
    public List<SubmissionView> mySubmissions(AuthUser user, @PathVariable UUID id) {
        return submissionService.mineFor(user, id);
    }

    @GetMapping("/{id}/submissions")
    @PreAuthorize(TEACHER_OR_ADMIN)
    public List<SubmissionView> submissions(AuthUser user, @PathVariable UUID id) {
        return submissionService.forAssignment(user, id);
    }

    @PostMapping("/uploads")
    public PresignedUpload upload(AuthUser user, @Valid @RequestBody UploadRequest request) {
        return files.presign(user, request);
    }
}
