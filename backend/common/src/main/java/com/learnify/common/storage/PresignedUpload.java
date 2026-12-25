package com.learnify.common.storage;

import java.time.Instant;
import java.util.Map;

/**
 * Where and how the client should upload a file. {@code fileUrl} is set for public objects only;
 * private objects are referenced by {@code key}.
 */
public record PresignedUpload(String uploadUrl, String method, String key, String fileUrl,
                              Map<String, String> headers, Instant expiresAt) {
}
