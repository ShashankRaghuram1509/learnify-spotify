package com.learnify.placement.domain;

import com.learnify.common.persistence.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** An opening on another job board that a student kept. */
@Getter
@Entity
@Table(name = "saved_jobs")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class SavedJob extends BaseEntity {

    @Column(name = "student_id", nullable = false)
    private UUID studentId;

    @Column(nullable = false, length = 20)
    private String source;

    @Column(name = "external_id", nullable = false, length = 300)
    private String externalId;

    @Column(nullable = false, length = 300)
    private String title;

    @Column(length = 300)
    private String company;

    @Column(length = 300)
    private String location;

    @Column(nullable = false, length = 2000)
    private String url;

    public SavedJob(UUID studentId, String source, String externalId, String title, String company, String location, String url) {
        this.studentId = studentId;
        this.source = source;
        this.externalId = externalId;
        this.title = title;
        this.company = company;
        this.location = location;
        this.url = url;
    }
}
