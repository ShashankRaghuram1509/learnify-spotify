package com.learnify.course.service;

import com.learnify.common.storage.StorageService;
import com.learnify.common.web.ApiException;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Component;

/**
 * A media reference is either an external http(s) URL or the key of a file uploaded to S3.
 * Keys under "public/courses/" are public course media (thumbnails, intro videos); keys under
 * "private/courses/&lt;courseId&gt;/" are lesson files and resources, served to enrolled students via presigned URLs.
 */
@Component
@RequiredArgsConstructor
public class MediaRefs {

    static final String PUBLIC_COURSE_PREFIX = StorageService.PUBLIC_PREFIX + "courses/";
    static final String PRIVATE_COURSE_PREFIX = StorageService.PRIVATE_PREFIX + "courses/";

    private final ObjectProvider<StorageService> storage;

    public static String privateCoursePrefix(UUID courseId) {
        return PRIVATE_COURSE_PREFIX + courseId + "/";
    }

    /** For course thumbnails and intro videos: an http(s) URL or a public upload. Public keys are stored as URLs. */
    public String requirePublic(String ref, String field) {
        if (ref == null || isHttpUrl(ref)) {
            return ref;
        }
        if (ref.startsWith(PUBLIC_COURSE_PREFIX) && !ref.contains("..")) {
            StorageService storageService = storage.getIfAvailable();
            return storageService == null ? ref : storageService.publicUrl(ref);
        }
        throw ApiException.badRequest(field + " must be an http(s) URL or a public upload");
    }

    /** For lesson files and resources: an http(s) URL, a public upload, or a private upload of this course. */
    public String requireCourseRef(UUID courseId, String ref, String field) {
        if (ref == null || isHttpUrl(ref)) {
            return ref;
        }
        boolean allowed = !ref.contains("..")
                && (ref.startsWith(PUBLIC_COURSE_PREFIX) || ref.startsWith(privateCoursePrefix(courseId)));
        if (!allowed) {
            throw ApiException.badRequest(field + " must be an http(s) URL or a file uploaded for this course");
        }
        return ref;
    }

    /** Turns a stored reference into a URL the client can open (presigning private files). */
    public String resolve(String ref) {
        if (ref == null || isHttpUrl(ref)) {
            return ref;
        }
        StorageService storageService = storage.getIfAvailable();
        if (storageService == null) {
            return null;
        }
        if (ref.startsWith(StorageService.PUBLIC_PREFIX)) {
            return storageService.publicUrl(ref);
        }
        if (ref.startsWith(StorageService.PRIVATE_PREFIX)) {
            return storageService.presignDownload(ref);
        }
        return null;
    }

    static boolean isHttpUrl(String value) {
        String lower = value.toLowerCase();
        return lower.startsWith("https://") || lower.startsWith("http://");
    }
}
