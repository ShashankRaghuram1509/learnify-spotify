package com.learnify.course.service;

import com.learnify.common.security.AuthUser;
import com.learnify.common.storage.PresignedUpload;
import com.learnify.common.storage.StorageService;
import com.learnify.common.web.ApiException;
import com.learnify.course.web.CourseDtos.UploadRequest;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Hands out presigned S3 upload URLs. The client PUTs the file straight to S3, then saves the returned key (or
 * fileUrl for public media) on the course, lesson or resource.
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class UploadService {

    private static final Set<String> IMAGE_TYPES = Set.of("image/png", "image/jpeg", "image/webp", "image/gif");
    private static final Set<String> BLOCKED_TYPES = Set.of("text/html", "application/xhtml+xml", "image/svg+xml",
            "application/javascript", "text/javascript");

    private static final long MB = 1024L * 1024;
    private static final Map<String, Long> MAX_BYTES = Map.of(
            "thumbnail", 10 * MB, "intro", 500 * MB, "lesson", 2048 * MB, "resource", 200 * MB);

    private final ObjectProvider<StorageService> storage;
    private final CourseAccess access;

    public PresignedUpload presign(AuthUser user, UploadRequest request) {
        StorageService storageService = storage.getIfAvailable();
        if (storageService == null) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "File storage is not configured");
        }
        StorageService.requireSize(request.sizeBytes(), MAX_BYTES.getOrDefault(request.kind(), MB));
        String contentType = request.contentType().toLowerCase(Locale.ROOT);
        String prefix = switch (request.kind()) {
            case "thumbnail" -> {
                if (!IMAGE_TYPES.contains(contentType)) {
                    throw ApiException.badRequest("A thumbnail must be a PNG, JPEG, WebP or GIF image");
                }
                yield publicPrefix(user, request);
            }
            case "intro" -> {
                if (!contentType.startsWith("video/")) {
                    throw ApiException.badRequest("An intro must be a video");
                }
                yield publicPrefix(user, request);
            }
            case "lesson", "resource" -> {
                if (BLOCKED_TYPES.contains(contentType)) {
                    throw ApiException.badRequest("This file type cannot be uploaded");
                }
                if (request.courseId() == null) {
                    throw ApiException.badRequest("courseId is required for lesson and resource files");
                }
                access.requireEditable(user, request.courseId());
                yield MediaRefs.privateCoursePrefix(request.courseId()) + request.kind() + "s";
            }
            default -> throw ApiException.badRequest("Unknown upload kind");
        };
        return storageService.presignUpload(StorageService.buildKey(prefix, request.fileName()), contentType,
                request.sizeBytes());
    }

    private String publicPrefix(AuthUser user, UploadRequest request) {
        if (request.courseId() != null) {
            access.requireEditable(user, request.courseId());
            return MediaRefs.PUBLIC_COURSE_PREFIX + request.courseId();
        }
        return MediaRefs.PUBLIC_COURSE_PREFIX + "drafts/" + user.id();
    }
}
