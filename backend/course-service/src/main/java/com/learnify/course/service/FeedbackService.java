package com.learnify.course.service;

import com.learnify.common.events.Events;
import com.learnify.common.events.NotificationRequestedEvent;
import com.learnify.common.messaging.OutboxService;
import com.learnify.common.security.AuthUser;
import com.learnify.common.web.ApiException;
import com.learnify.common.web.PageResponse;
import com.learnify.course.domain.Course;
import com.learnify.course.domain.CourseFeedback;
import com.learnify.course.domain.CourseFeedbackRepository;
import com.learnify.course.domain.ReviewRepository;
import com.learnify.course.web.CourseDtos.FeedbackRequest;
import com.learnify.course.web.CourseDtos.FeedbackResponse;
import com.learnify.course.web.CourseDtos.PlatformCourseStats;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class FeedbackService {

    private final CourseFeedbackRepository feedback;
    private final ReviewRepository reviews;
    private final CourseAccess access;
    private final OutboxService outbox;
    private final JdbcClient jdbc;

    /** Stores the feedback and tells the teacher. */
    @Transactional
    public FeedbackResponse create(AuthUser admin, UUID courseId, FeedbackRequest request) {
        Course course = access.requireCourse(courseId);
        if (request.reviewId() != null && reviews.findByIdAndCourseId(request.reviewId(), courseId).isEmpty()) {
            throw ApiException.badRequest("That review belongs to another course");
        }
        CourseFeedback entry = new CourseFeedback(course, admin.id(), admin.displayName());
        entry.setReviewId(request.reviewId());
        entry.setRating(request.rating());
        entry.setFeedbackText(request.feedbackText().trim());
        entry.setImprovementSuggestions(request.improvementSuggestions() == null || request.improvementSuggestions().isBlank()
                ? null : request.improvementSuggestions().trim());
        feedback.saveAndFlush(entry);
        outbox.enqueue(Events.NOTIFICATION_REQUESTED, NotificationRequestedEvent.of(course.getTeacherId(), "feedback",
                "Feedback on " + course.getTitle(), entry.getFeedbackText(), "/teach/feedback", true));
        return view(entry);
    }

    /** Admins see all feedback, teachers the feedback on their own courses. */
    public PageResponse<FeedbackResponse> list(AuthUser user, UUID courseId, Pageable pageable) {
        if (courseId != null) {
            access.requireEditable(user, courseId);
            return PageResponse.of(feedback.findForCourse(courseId, pageable), FeedbackService::view);
        }
        return PageResponse.of(user.isAdmin() ? feedback.findAllWithCourse(pageable)
                : feedback.findForTeacher(user.id(), pageable), FeedbackService::view);
    }

    @Transactional
    public void delete(UUID id) {
        feedback.deleteById(id);
    }

    public PlatformCourseStats platformStats() {
        return jdbc.sql("""
                SELECT (SELECT COUNT(*) FROM courses) AS courses,
                       (SELECT COUNT(*) FROM courses WHERE published) AS published,
                       (SELECT COUNT(*) FROM courses WHERE is_premium) AS premium,
                       (SELECT COUNT(DISTINCT teacher_id) FROM courses) AS teachers,
                       (SELECT COUNT(*) FROM lessons) AS lessons,
                       (SELECT COUNT(*) FROM reviews) AS reviews,
                       (SELECT COALESCE(ROUND(AVG(rating), 1), 0) FROM reviews) AS average_rating""")
                .query((rs, row) -> new PlatformCourseStats(rs.getLong("courses"), rs.getLong("published"), rs.getLong("premium"),
                        rs.getLong("teachers"), rs.getLong("lessons"), rs.getLong("reviews"), rs.getDouble("average_rating")))
                .single();
    }

    private static FeedbackResponse view(CourseFeedback f) {
        return new FeedbackResponse(f.getId(), f.getCourse().getId(), f.getCourse().getTitle(), f.getReviewId(), f.getAdminName(),
                f.getRating(), f.getFeedbackText(), f.getImprovementSuggestions(), f.getCreatedAt());
    }
}
