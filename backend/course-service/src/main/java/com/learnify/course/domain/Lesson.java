package com.learnify.course.domain;

import com.learnify.common.persistence.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@Entity
@Table(name = "lessons")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Lesson extends BaseEntity {

    public static final String VIDEO = "video";
    public static final String TEXT = "text";
    public static final String PDF = "pdf";
    public static final String LINK = "link";

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "module_id", nullable = false)
    private CourseModule module;

    @Column(nullable = false, length = 200)
    private String title;

    /** video, text, pdf or link. */
    @Column(name = "content_type", nullable = false, length = 20)
    private String contentType;

    @Column(name = "content_url")
    private String contentUrl;

    @Column(name = "content_text")
    private String contentText;

    @Column(name = "duration_minutes")
    private Integer durationMinutes;

    @Column(nullable = false)
    private int position;

    public Lesson(CourseModule module, String title, String contentType, int position) {
        this.module = module;
        this.title = title;
        this.contentType = contentType;
        this.position = position;
    }
}
