package com.learnify.course.service;

import com.learnify.common.security.AuthUser;
import com.learnify.common.web.ApiException;
import com.learnify.common.web.PageResponse;
import com.learnify.course.domain.Course;
import com.learnify.course.domain.Review;
import com.learnify.course.domain.ReviewRepository;
import com.learnify.course.web.CourseDtos.AdminReview;
import com.learnify.course.web.CourseDtos.ReviewRequest;
import com.learnify.course.web.CourseDtos.ReviewResponse;
import com.learnify.course.web.CourseDtos.ReviewsPage;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ReviewService {

    private final ReviewRepository reviews;
    private final CourseAccess access;
    private final CourseViews views;
    private final TransactionTemplate tx;

    public ReviewsPage list(UUID courseId, Pageable pageable) {
        access.requireCourse(courseId);
        CourseViews.Stats stats = views.stats(List.of(courseId)).getOrDefault(courseId, CourseViews.Stats.EMPTY);
        return new ReviewsPage(stats.averageRating(), stats.reviewCount(),
                PageResponse.of(reviews.findByCourseId(courseId, pageable), ReviewService::toResponse));
    }

    /** Reviews of every course for the admin console; maxRating narrows the list to unhappy students. */
    public PageResponse<AdminReview> all(int maxRating, Pageable pageable) {
        return PageResponse.of(reviews.findAllForAdmin(maxRating, pageable), r -> new AdminReview(r.getId(), r.getCourseId(),
                r.getCourseTitle(), r.getTeacherName(), r.getUserName(), r.getRating(), r.getComment(), r.getCreatedAt()));
    }

    public Optional<ReviewResponse> mine(AuthUser user, UUID courseId) {
        return reviews.findByCourseIdAndUserId(courseId, user.id()).map(ReviewService::toResponse);
    }

    /** Students review courses they are enrolled in; a second review replaces the first. */
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public ReviewResponse upsert(AuthUser user, UUID courseId, ReviewRequest request) {
        Course course = access.requireCourse(courseId);
        if (course.isOwnedBy(user.id())) {
            throw ApiException.forbidden("You cannot review your own course");
        }
        if (!access.isEnrolled(courseId)) {
            throw ApiException.forbidden("Enroll in this course to review it");
        }
        return tx.execute(status -> {
            Review review = reviews.findByCourseIdAndUserId(courseId, user.id())
                    .orElseGet(() -> new Review(courseId, user.id(), user.displayName()));
            review.setUserName(user.displayName());
            review.setRating(request.rating());
            review.setComment(request.comment() == null || request.comment().isBlank() ? null : request.comment().trim());
            return toResponse(reviews.saveAndFlush(review));
        });
    }

    @Transactional
    public void deleteMine(AuthUser user, UUID courseId) {
        reviews.findByCourseIdAndUserId(courseId, user.id()).ifPresent(reviews::delete);
    }

    @Transactional
    public void delete(AuthUser user, UUID courseId, UUID reviewId) {
        Review review = reviews.findByIdAndCourseId(reviewId, courseId)
                .orElseThrow(() -> ApiException.notFound("Review not found"));
        if (!user.isAdmin() && !review.getUserId().equals(user.id())) {
            throw ApiException.forbidden("Only the author or an admin can delete this review");
        }
        reviews.delete(review);
    }

    private static ReviewResponse toResponse(Review review) {
        return new ReviewResponse(review.getId(), review.getUserId(), review.getUserName(), review.getRating(),
                review.getComment(), review.getCreatedAt(), review.getUpdatedAt());
    }
}
