package com.learnify.placement.domain;

import com.learnify.common.persistence.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** What a teacher of one of the student's courses says about them, for one application. */
@Getter
@Setter
@Entity
@Table(name = "recommendations")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Recommendation extends BaseEntity {

    public static final String NOT_RECOMMENDED = "not_recommended";

    @Column(name = "application_id", nullable = false)
    private UUID applicationId;

    @Column(name = "teacher_id", nullable = false)
    private UUID teacherId;

    @Column(name = "teacher_name", length = 200)
    private String teacherName;

    @Column(nullable = false)
    private int rating;

    @Column(name = "technical_skills")
    private String technicalSkills;

    @Column(name = "soft_skills")
    private String softSkills;

    private String strengths;

    private String improvements;

    /** highly_recommended, recommended or not_recommended. */
    @Column(nullable = false, length = 30)
    private String verdict;

    public Recommendation(UUID applicationId, UUID teacherId) {
        this.applicationId = applicationId;
        this.teacherId = teacherId;
    }
}
