package com.learnify.course.web;

import com.learnify.common.client.CourseSummary;
import com.learnify.common.security.AuthUser;
import com.learnify.common.storage.PresignedUpload;
import com.learnify.common.web.ApiException;
import com.learnify.common.web.PageResponse;
import com.learnify.course.service.CourseService;
import com.learnify.course.service.UploadService;
import com.learnify.course.web.CourseDtos.CourseCard;
import com.learnify.course.web.CourseDtos.CourseContent;
import com.learnify.course.web.CourseDtos.CourseDetail;
import com.learnify.course.web.CourseDtos.CourseRequest;
import com.learnify.course.web.CourseDtos.UploadRequest;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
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
@RequestMapping("/api/courses")
@RequiredArgsConstructor
public class CourseController {

    private static final String TEACHER_OR_ADMIN = "hasAnyRole('teacher','admin')";

    private final CourseService courseService;
    private final UploadService uploadService;

    /** Public catalog. pricing: "free", "premium" or empty for all. */
    @GetMapping
    public PageResponse<CourseCard> catalog(@RequestParam(required = false) String q,
                                            @RequestParam(required = false) UUID categoryId,
                                            @RequestParam(required = false) String pricing,
                                            @RequestParam(defaultValue = "0") int page,
                                            @RequestParam(defaultValue = "20") int size) {
        Boolean premium = switch (pricing == null ? "" : pricing) {
            case "free" -> false;
            case "premium" -> true;
            case "" -> null;
            default -> throw ApiException.badRequest("pricing must be free or premium");
        };
        return courseService.catalog(q, categoryId, premium, newestFirst(page, size));
    }

    @GetMapping("/all")
    @PreAuthorize("hasRole('admin')")
    public PageResponse<CourseCard> all(@RequestParam(required = false) String q,
                                        @RequestParam(defaultValue = "0") int page,
                                        @RequestParam(defaultValue = "20") int size) {
        return courseService.allCourses(q, newestFirst(page, size));
    }

    @GetMapping("/teaching")
    @PreAuthorize(TEACHER_OR_ADMIN)
    public List<CourseCard> teaching(AuthUser user) {
        return courseService.teaching(user);
    }

    @GetMapping("/{courseId}")
    public CourseDetail detail(@PathVariable UUID courseId, Optional<AuthUser> user) {
        return courseService.detail(courseId, user);
    }

    @GetMapping("/{courseId}/content")
    public CourseContent content(AuthUser user, @PathVariable UUID courseId) {
        return courseService.content(user, courseId);
    }

    /** Used by other services (enrollment, assessment, payment). */
    @GetMapping("/{courseId}/summary")
    @PreAuthorize("isAuthenticated()")
    public CourseSummary summary(@PathVariable UUID courseId) {
        return courseService.summary(courseId);
    }

    @GetMapping("/summaries")
    @PreAuthorize("isAuthenticated()")
    public List<CourseSummary> summaries(@RequestParam Set<UUID> ids) {
        if (ids.size() > 200) {
            throw ApiException.badRequest("At most 200 ids");
        }
        return courseService.summaries(ids);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize(TEACHER_OR_ADMIN)
    public CourseDetail create(AuthUser user, @Valid @RequestBody CourseRequest request) {
        return courseService.create(user, request);
    }

    @PutMapping("/{courseId}")
    @PreAuthorize(TEACHER_OR_ADMIN)
    public CourseDetail update(AuthUser user, @PathVariable UUID courseId, @Valid @RequestBody CourseRequest request) {
        return courseService.update(user, courseId, request);
    }

    /** Archives the course (hidden from the catalog; enrolled students keep access). */
    @DeleteMapping("/{courseId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize(TEACHER_OR_ADMIN)
    public void archive(AuthUser user, @PathVariable UUID courseId) {
        courseService.archive(user, courseId);
    }

    @PostMapping("/uploads")
    @PreAuthorize(TEACHER_OR_ADMIN)
    public PresignedUpload upload(AuthUser user, @Valid @RequestBody UploadRequest request) {
        return uploadService.presign(user, request);
    }

    static Pageable newestFirst(int page, int size) {
        return PageRequest.of(Math.max(page, 0), Math.max(1, Math.min(size, 100)), Sort.by(Sort.Direction.DESC, "createdAt"));
    }
}
