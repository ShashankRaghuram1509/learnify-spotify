package com.learnify.course.web;

import com.learnify.common.web.PageResponse;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

public final class CourseDtos {

    private CourseDtos() {
    }

    public record CategoryResponse(UUID id, String name, String description) {
    }

    /** A course in lists (catalog, "my courses"). */
    public record CourseCard(
            UUID id,
            String title,
            String description,
            String thumbnailUrl,
            boolean premium,
            BigDecimal price,
            UUID teacherId,
            String teacherName,
            List<CategoryResponse> categories,
            List<String> tags,
            Double averageRating,
            long reviewCount,
            int lessonCount,
            int totalMinutes,
            boolean published,
            Instant createdAt) {
    }

    /** The public course page: everything in the card plus the intro video and the outline of the curriculum. */
    public record CourseDetail(
            UUID id,
            String title,
            String description,
            String thumbnailUrl,
            String videoUrl,
            boolean premium,
            BigDecimal price,
            UUID teacherId,
            String teacherName,
            List<CategoryResponse> categories,
            List<String> tags,
            Double averageRating,
            long reviewCount,
            int lessonCount,
            int totalMinutes,
            boolean published,
            Instant createdAt,
            Instant updatedAt,
            List<ModuleOutline> modules) {
    }

    public record ModuleOutline(UUID id, String title, int position, List<LessonOutline> lessons) {
    }

    public record LessonOutline(UUID id, String title, String contentType, Integer durationMinutes, int position) {
    }

    /** Full curriculum with lesson content: only for enrolled students, the course's teacher and admins. */
    public record CourseContent(UUID courseId, String title, UUID teacherId, List<ModuleContent> modules,
                                List<ResourceResponse> resources) {
    }

    public record ModuleContent(UUID id, String title, int position, List<LessonContent> lessons) {
    }

    public record LessonContent(UUID id, String title, String contentType, String contentUrl, String contentText,
                                Integer durationMinutes, int position, String contentRef) {
    }

    public record ResourceResponse(UUID id, String title, String description, String resourceType, String url, int position) {
    }

    public record CourseRequest(
            @NotBlank @Size(max = 200) String title,
            @Size(max = 10000) String description,
            @Size(max = 2048) String thumbnailUrl,
            @Size(max = 2048) String videoUrl,
            boolean premium,
            @NotNull @DecimalMin("0.00") @DecimalMax("100000.00") @Digits(integer = 8, fraction = 2) BigDecimal price,
            Set<UUID> categoryIds,
            @Size(max = 20) List<@NotBlank @Size(max = 40) String> tags,
            Boolean published) {
    }

    public record ModuleRequest(@NotBlank @Size(max = 200) String title, @Min(0) Integer position) {
    }

    public record LessonRequest(
            @NotBlank @Size(max = 200) String title,
            @NotBlank @Pattern(regexp = "video|text|pdf|link", message = "must be video, text, pdf or link") String contentType,
            @Size(max = 2048) String contentUrl,
            @Size(max = 100000) String contentText,
            @Min(0) @Max(1440) Integer durationMinutes,
            @Min(0) Integer position) {
    }

    public record ResourceRequest(
            @NotBlank @Size(max = 200) String title,
            @Size(max = 2000) String description,
            @NotBlank @Pattern(regexp = "link|file|pdf|video|code|other") String resourceType,
            @Size(max = 2048) String url,
            @Size(max = 512) String fileKey) {
    }

    public record ReviewRequest(@Min(1) @Max(5) int rating, @Size(max = 2000) String comment) {
    }

    public record ReviewResponse(UUID id, UUID userId, String userName, int rating, String comment, Instant createdAt,
                                 Instant updatedAt) {
    }

    public record ReviewsPage(Double averageRating, long reviewCount, PageResponse<ReviewResponse> reviews) {
    }

    /**
     * kind: thumbnail (image) and intro (video) are public course media; lesson and resource files are private to the
     * course and need courseId.
     */
    public record UploadRequest(
            @NotBlank @Size(max = 200) String fileName,
            @NotBlank @Pattern(regexp = "[\\w.+-]+/[\\w.+-]+", message = "must be a MIME type") String contentType,
            @NotBlank @Pattern(regexp = "thumbnail|intro|lesson|resource", message = "must be thumbnail, intro, lesson or resource") String kind,
            UUID courseId,
            @NotNull Long sizeBytes) {
    }

    /** A review with the course it is about, for the admin console. */
    public record AdminReview(UUID id, UUID courseId, String courseTitle, String teacherName, String userName, int rating,
                              String comment, Instant createdAt) {
    }

    /** An admin's advice to a course's teacher, optionally prompted by a student review. */
    public record FeedbackRequest(
            @NotBlank @Size(max = 4000) String feedbackText,
            @Size(max = 4000) String improvementSuggestions,
            @Min(1) @Max(5) Integer rating,
            UUID reviewId) {
    }

    public record FeedbackResponse(UUID id, UUID courseId, String courseTitle, UUID reviewId, String adminName, Integer rating,
                                   String feedbackText, String improvementSuggestions, Instant createdAt) {
    }

    public record PlatformCourseStats(long courses, long published, long premium, long teachers, long lessons, long reviews,
                                      double averageRating) {
    }

    public record CategoryRequest(@NotBlank @Size(max = 100) String name, @Size(max = 500) String description) {
    }
}
