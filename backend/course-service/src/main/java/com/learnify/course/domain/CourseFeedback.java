package com.learnify.course.domain;

import com.learnify.common.persistence.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Advice from an admin to the course's teacher. Students never see it. */
@Getter
@Setter
@Entity
@Table(name = "course_feedback")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class CourseFeedback extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "course_id", nullable = false)
    private Course course;

    @Column(name = "review_id")
    private UUID reviewId;

    @Column(name = "admin_id", nullable = false)
    private UUID adminId;

    @Column(name = "admin_name", length = 200)
    private String adminName;

    private Integer rating;

    @Column(name = "feedback_text", nullable = false)
    private String feedbackText;

    @Column(name = "improvement_suggestions")
    private String improvementSuggestions;

    public CourseFeedback(Course course, UUID adminId, String adminName) {
        this.course = course;
        this.adminId = adminId;
        this.adminName = adminName;
    }
}
