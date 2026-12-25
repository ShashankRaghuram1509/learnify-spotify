package com.learnify.user.user;

import com.learnify.common.security.AuthUser;
import com.learnify.common.storage.PresignedUpload;
import com.learnify.common.storage.StorageService;
import com.learnify.common.web.ApiException;
import com.learnify.user.user.UserDtos.AvatarUploadRequest;
import java.util.Locale;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class AvatarService {

    private static final Set<String> TYPES = Set.of("image/png", "image/jpeg", "image/webp");
    private static final long MAX_BYTES = 5L * 1024 * 1024;

    private final ObjectProvider<StorageService> storage;

    /** The client uploads the picture, then saves the returned fileUrl as avatarUrl. */
    public PresignedUpload presign(AuthUser user, AvatarUploadRequest request) {
        StorageService storageService = storage.getIfAvailable();
        if (storageService == null) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "File storage is not configured");
        }
        String contentType = request.contentType().toLowerCase(Locale.ROOT);
        if (!TYPES.contains(contentType)) {
            throw ApiException.badRequest("Use a PNG, JPEG or WebP picture");
        }
        StorageService.requireSize(request.sizeBytes(), MAX_BYTES);
        return storageService.presignUpload(StorageService.buildKey(StorageService.PUBLIC_PREFIX + "avatars/" + user.id(),
                request.fileName()), contentType, request.sizeBytes());
    }
}
