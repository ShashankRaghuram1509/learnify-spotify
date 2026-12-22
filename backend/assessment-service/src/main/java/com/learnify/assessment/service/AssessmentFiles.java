package com.learnify.assessment.service;

import com.learnify.assessment.domain.Assignment;
import com.learnify.assessment.domain.Submission;
import com.learnify.assessment.domain.SubmissionRepository;
import com.learnify.assessment.web.AssessmentDtos.DownloadLink;
import com.learnify.assessment.web.AssessmentDtos.UploadRequest;
import com.learnify.common.security.AuthUser;
import com.learnify.common.storage.PresignedUpload;
import com.learnify.common.storage.StorageService;
import com.learnify.common.web.ApiException;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Presigned uploads and downloads for assignment attachments and students' answer files (all private). */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AssessmentFiles {

    private static final Set<String> BLOCKED_TYPES = Set.of("text/html", "application/xhtml+xml", "image/svg+xml",
            "application/javascript", "text/javascript");

    private final ObjectProvider<StorageService> storage;
    private final AssessmentAccess access;
    private final SubmissionRepository submissions;

    public PresignedUpload presign(AuthUser user, UploadRequest request) {
        String contentType = request.contentType().toLowerCase(Locale.ROOT);
        if (BLOCKED_TYPES.contains(contentType)) {
            throw ApiException.badRequest("This file type cannot be uploaded");
        }
        String prefix;
        if ("answer".equals(request.kind())) {
            if (request.assignmentId() == null) {
                throw ApiException.badRequest("assignmentId is required for answer files");
            }
            Assignment assignment = access.requireViewable(user, request.assignmentId());
            prefix = AssignmentService.UploadPrefixes.answers(assignment.getId(), user.id());
        } else {
            if (request.courseId() == null) {
                throw ApiException.badRequest("courseId is required for attachments");
            }
            access.requireTeachableCourse(user, request.courseId());
            prefix = AssignmentService.UploadPrefixes.attachments(request.courseId());
        }
        return storage().presignUpload(StorageService.buildKey(prefix, request.fileName()), contentType);
    }

    public DownloadLink attachment(AuthUser user, UUID assignmentId) {
        Assignment assignment = access.requireViewable(user, assignmentId);
        String ref = assignment.getAttachmentUrl();
        if (ref == null) {
            throw ApiException.notFound("This assignment has no attachment");
        }
        return new DownloadLink(Views.isHttpUrl(ref) ? ref : storage().presignDownload(ref));
    }

    public DownloadLink answerFile(AuthUser user, UUID submissionId) {
        Submission submission = submissions.findById(submissionId)
                .orElseThrow(() -> ApiException.notFound("Submission not found"));
        Assignment assignment = access.requireAssignment(submission.getAssignmentId());
        if (!access.canManage(user, assignment) && !submission.getStudentId().equals(user.id())) {
            throw ApiException.notFound("Submission not found");
        }
        if (submission.getFileKey() == null) {
            throw ApiException.notFound("This submission has no file");
        }
        return new DownloadLink(storage().presignDownload(submission.getFileKey()));
    }

    private StorageService storage() {
        StorageService storageService = storage.getIfAvailable();
        if (storageService == null) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "File storage is not configured");
        }
        return storageService;
    }
}
