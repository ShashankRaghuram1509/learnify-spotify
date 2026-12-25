package com.learnify.common.storage;

import com.learnify.common.web.ApiException;
import java.time.Duration;
import java.util.Map;
import java.util.UUID;
import org.springframework.util.StringUtils;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.NoSuchKeyException;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.model.S3Exception;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;
import software.amazon.awssdk.services.s3.presigner.model.GetObjectPresignRequest;
import software.amazon.awssdk.services.s3.presigner.model.PresignedPutObjectRequest;
import software.amazon.awssdk.services.s3.presigner.model.PutObjectPresignRequest;

/**
 * Clients upload and download files directly to/from S3 with short-lived presigned URLs, so file bytes never
 * pass through the services. Keys under "public/" are readable by anyone (course media); keys under
 * "private/" are only reachable through a presigned download URL.
 */
public class StorageService {

    public static final String PUBLIC_PREFIX = "public/";
    public static final String PRIVATE_PREFIX = "private/";

    private final S3Client s3Client;
    private final S3Presigner presigner;
    private final StorageProperties properties;

    public StorageService(S3Client s3Client, S3Presigner presigner, StorageProperties properties) {
        this.s3Client = s3Client;
        this.presigner = presigner;
        this.properties = properties;
    }

    /**
     * The size is part of the signature: storage rejects a body of any other length, so the limit the caller checked
     * cannot be bypassed.
     */
    public PresignedUpload presignUpload(String key, String contentType, long sizeBytes) {
        PutObjectRequest put = PutObjectRequest.builder()
                .bucket(properties.getBucket())
                .key(key)
                .contentType(contentType)
                .contentLength(sizeBytes)
                .build();
        PresignedPutObjectRequest presigned = presigner.presignPutObject(PutObjectPresignRequest.builder()
                .signatureDuration(properties.getUploadUrlTtl())
                .putObjectRequest(put)
                .build());
        String fileUrl = key.startsWith(PUBLIC_PREFIX) ? publicUrl(key) : null;
        return new PresignedUpload(presigned.url().toString(), "PUT", key, fileUrl,
                Map.of("Content-Type", contentType), presigned.expiration());
    }

    public String presignDownload(String key) {
        return presignGet(key, properties.getDownloadUrlTtl());
    }

    /** A link to course media that stays valid while the student watches or reads. */
    public String presignMedia(String key) {
        return presignGet(key, properties.getMediaUrlTtl());
    }

    private String presignGet(String key, Duration ttl) {
        GetObjectRequest get = GetObjectRequest.builder().bucket(properties.getBucket()).key(key).build();
        return presigner.presignGetObject(GetObjectPresignRequest.builder()
                        .signatureDuration(ttl)
                        .getObjectRequest(get)
                        .build())
                .url().toString();
    }

    public String publicUrl(String key) {
        String base;
        if (StringUtils.hasText(properties.getPublicBaseUrl())) {
            base = properties.getPublicBaseUrl();
        } else if (StringUtils.hasText(properties.getPublicEndpoint())) {
            base = properties.getPublicEndpoint() + "/" + properties.getBucket();
        } else if (StringUtils.hasText(properties.getEndpoint())) {
            base = properties.getEndpoint() + "/" + properties.getBucket();
        } else {
            base = "https://" + properties.getBucket() + ".s3." + properties.getRegion() + ".amazonaws.com";
        }
        return stripTrailingSlash(base) + "/" + key;
    }

    public boolean exists(String key) {
        try {
            s3Client.headObject(b -> b.bucket(properties.getBucket()).key(key));
            return true;
        } catch (NoSuchKeyException e) {
            return false;
        } catch (S3Exception e) {
            if (e.statusCode() == 404) {
                return false;
            }
            throw e;
        }
    }

    /** Copies a file inside the bucket, for example to a key that no upload URL points to. */
    public void copy(String fromKey, String toKey) {
        s3Client.copyObject(b -> b.sourceBucket(properties.getBucket()).sourceKey(fromKey)
                .destinationBucket(properties.getBucket()).destinationKey(toKey));
    }

    public static void requireSize(long sizeBytes, long maxBytes) {
        if (sizeBytes <= 0) {
            throw ApiException.badRequest("The file is empty");
        }
        if (sizeBytes > maxBytes) {
            throw ApiException.badRequest("The file is too large. The limit is " + maxBytes / (1024 * 1024) + " MB");
        }
    }

    public void delete(String key) {
        s3Client.deleteObject(b -> b.bucket(properties.getBucket()).key(key));
    }

    /** Builds a unique key such as "public/courses/&lt;owner&gt;/&lt;uuid&gt;-intro.mp4". */
    public static String buildKey(String prefix, String fileName) {
        return stripTrailingSlash(prefix) + "/" + UUID.randomUUID() + "-" + sanitizeFileName(fileName);
    }

    static String sanitizeFileName(String fileName) {
        String cleaned = fileName == null ? "" : fileName.replaceAll("[^A-Za-z0-9._-]", "_");
        if (cleaned.length() > 100) {
            cleaned = cleaned.substring(cleaned.length() - 100);
        }
        return cleaned.isBlank() ? "file" : cleaned;
    }

    private static String stripTrailingSlash(String value) {
        return value.endsWith("/") ? value.substring(0, value.length() - 1) : value;
    }
}
