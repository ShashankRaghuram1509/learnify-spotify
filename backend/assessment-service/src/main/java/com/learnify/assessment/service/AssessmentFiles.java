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
import org.springframework.data.domain.Limit;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/** Presigned uploads and downloads for assignment attachments and students' answer files (all private). */
@Service
@RequiredArgsConstructor
public class AssessmentFiles {

    private static final Set<String> BLOCKED_TYPES = Set.of("text/html", "application/xhtml+xml", "image/svg+xml",
            "application/javascript", "text/javascript");

    private static final long MB = 1024L * 1024;
    private static final long MAX_ANSWER_BYTES = 50 * MB;
    private static final long MAX_ATTACHMENT_BYTES = 200 * MB;

    private final ObjectProvider<StorageService> storage;
    private final AssessmentAccess access;
    private final SubmissionRepository submissions;

    public PresignedUpload presign(AuthUser user, UploadRequest request) {
        String contentType = request.contentType().toLowerCase(Locale.ROOT);
        if (BLOCKED_TYPES.contains(contentType)) {
            throw ApiException.badRequest("This file type cannot be uploaded");
        }
        StorageService.requireSize(request.sizeBytes(), "answer".equals(request.kind()) ? MAX_ANSWER_BYTES : MAX_ATTACHMENT_BYTES);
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
        return storage().presignUpload(StorageService.buildKey(prefix, request.fileName()), contentType,
                request.sizeBytes());
    }

    public DownloadLink attachment(AuthUser user, UUID assignmentId) {
        Assignment assignment = access.requireViewable(user, assignmentId);
        if (assignment.isTest() && !access.canManage(user, assignment)
                && submissions.findIds(assignmentId, user.id(), Limit.of(1)).isEmpty()) {
            throw ApiException.forbidden("Start the test to see its questions");
        }
        String ref = assignment.getAttachmentUrl();
        if (ref == null) {
            throw ApiException.notFound("This assignment has no attachment");
        }
        return new DownloadLink(Views.isHttpUrl(ref) ? ref : storage().presignDownload(ref));
    }

    /**
     * Moves an uploaded answer out of reach of its upload URL, which stays valid for some minutes: what the teacher
     * opens is exactly what was handed in. Returns null and "" unchanged, because they mean "keep" and "remove".
     */
    public String secureAnswer(UUID assignmentId, UUID studentId, String fileKey) {
        if (fileKey == null || fileKey.isBlank()) {
            return fileKey;
        }
        String prefix = AssignmentService.UploadPrefixes.answers(assignmentId, studentId);
        if (!fileKey.startsWith(prefix) || fileKey.contains("..")) {
            throw ApiException.badRequest("fileKey must be a file you uploaded for this assignment");
        }
        if (!storage().exists(fileKey)) {
            throw ApiException.badRequest("Your file did not finish uploading. Attach it again");
        }
        String fileName = fileKey.substring(fileKey.lastIndexOf('/') + 1);
        String secured = prefix + "handed-in/" + UUID.randomUUID() + "/" + fileName;
        storage().copy(fileKey, secured);
        return secured;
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
