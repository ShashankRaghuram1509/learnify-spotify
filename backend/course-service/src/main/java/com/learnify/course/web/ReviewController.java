package com.learnify.course.web;

import com.learnify.common.security.AuthUser;
import com.learnify.course.service.ReviewService;
import com.learnify.course.web.CourseDtos.ReviewRequest;
import com.learnify.course.web.CourseDtos.ReviewResponse;
import com.learnify.course.web.CourseDtos.ReviewsPage;
import jakarta.validation.Valid;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/courses/{courseId}/reviews")
@RequiredArgsConstructor
public class ReviewController {

    private final ReviewService reviewService;

    @GetMapping
    public ReviewsPage list(@PathVariable UUID courseId,
                            @RequestParam(defaultValue = "0") int page,
                            @RequestParam(defaultValue = "20") int size) {
        return reviewService.list(courseId, CourseController.newestFirst(page, size));
    }

    @GetMapping("/me")
    public ResponseEntity<ReviewResponse> mine(AuthUser user, @PathVariable UUID courseId) {
        return ResponseEntity.of(reviewService.mine(user, courseId));
    }

    @PutMapping("/me")
    public ReviewResponse upsert(AuthUser user, @PathVariable UUID courseId, @Valid @RequestBody ReviewRequest request) {
        return reviewService.upsert(user, courseId, request);
    }

    @DeleteMapping("/me")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteMine(AuthUser user, @PathVariable UUID courseId) {
        reviewService.deleteMine(user, courseId);
    }

    @DeleteMapping("/{reviewId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(AuthUser user, @PathVariable UUID courseId, @PathVariable UUID reviewId) {
        reviewService.delete(user, courseId, reviewId);
    }
}
