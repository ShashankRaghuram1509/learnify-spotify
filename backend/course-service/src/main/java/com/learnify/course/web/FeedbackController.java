package com.learnify.course.web;

import com.learnify.common.security.AuthUser;
import com.learnify.common.web.PageResponse;
import com.learnify.course.service.FeedbackService;
import com.learnify.course.service.ReviewService;
import com.learnify.course.web.CourseDtos.AdminReview;
import com.learnify.course.web.CourseDtos.FeedbackRequest;
import com.learnify.course.web.CourseDtos.FeedbackResponse;
import com.learnify.course.web.CourseDtos.PlatformCourseStats;
import jakarta.validation.Valid;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Quality tools for admins, and the feedback teachers receive. GET /api/courses/** is public, so each method checks. */
@RestController
@RequestMapping("/api/courses")
@RequiredArgsConstructor
public class FeedbackController {

    private final FeedbackService feedbackService;
    private final ReviewService reviewService;

    @GetMapping("/feedback")
    @PreAuthorize("hasAnyRole('teacher','admin')")
    public PageResponse<FeedbackResponse> list(AuthUser user, @RequestParam(required = false) UUID courseId,
                                               @RequestParam(defaultValue = "0") int page,
                                               @RequestParam(defaultValue = "20") int size) {
        return feedbackService.list(user, courseId, CourseController.newestFirst(page, size));
    }

    @PostMapping("/{courseId}/feedback")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('admin')")
    public FeedbackResponse create(AuthUser user, @PathVariable UUID courseId, @Valid @RequestBody FeedbackRequest request) {
        return feedbackService.create(user, courseId, request);
    }

    @DeleteMapping("/feedback/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('admin')")
    public void delete(@PathVariable UUID id) {
        feedbackService.delete(id);
    }

    @GetMapping("/reviews")
    @PreAuthorize("hasRole('admin')")
    public PageResponse<AdminReview> reviews(@RequestParam(defaultValue = "5") int maxRating,
                                             @RequestParam(defaultValue = "0") int page,
                                             @RequestParam(defaultValue = "20") int size) {
        return reviewService.all(maxRating, CourseController.newestFirst(page, size));
    }

    @GetMapping("/platform-stats")
    @PreAuthorize("hasRole('admin')")
    public PlatformCourseStats platformStats() {
        return feedbackService.platformStats();
    }
}
