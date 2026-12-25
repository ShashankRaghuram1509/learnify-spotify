package com.learnify.placement.domain;

import com.learnify.common.persistence.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** A student's application to one of Learnify's own openings. */
@Getter
@Setter
@Entity
@Table(name = "applications")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Application extends BaseEntity {

    public static final String PENDING = "pending";
    public static final String SHORTLISTED = "shortlisted";
    public static final String SELECTED = "selected";
    public static final String REJECTED = "rejected";
    public static final String WITHDRAWN = "withdrawn";

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "job_id", nullable = false)
    private Job job;

    @Column(name = "student_id", nullable = false)
    private UUID studentId;

    @Column(name = "student_name", length = 200)
    private String studentName;

    @Column(name = "student_email", length = 320)
    private String studentEmail;

    /** An uploaded resume, private to the student, their teachers and admins. */
    @Column(name = "resume_key", length = 500)
    private String resumeKey;

    @Column(name = "resume_link", length = 1000)
    private String resumeLink;

    @Column(name = "cover_letter")
    private String coverLetter;

    @Column(nullable = false, length = 20)
    private String status = PENDING;

    /** What the placement team or company wrote back. */
    private String response;

    @Column(name = "decided_at")
    private Instant decidedAt;

    public Application(Job job, UUID studentId) {
        this.job = job;
        this.studentId = studentId;
    }

    /** A recommendation letter exists once the application got somewhere. */
    public boolean earnsLetter() {
        return SHORTLISTED.equals(status) || SELECTED.equals(status);
    }
}
