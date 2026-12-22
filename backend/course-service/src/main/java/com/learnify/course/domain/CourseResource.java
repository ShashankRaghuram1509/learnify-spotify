package com.learnify.course.domain;

import com.learnify.common.persistence.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** A downloadable or linked resource of a course: either an external {@code url} or an uploaded {@code fileKey}. */
@Getter
@Setter
@Entity
@Table(name = "course_resources")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class CourseResource extends BaseEntity {

    @Column(name = "course_id", nullable = false)
    private UUID courseId;

    @Column(nullable = false, length = 200)
    private String title;

    private String description;

    @Column(name = "resource_type", nullable = false, length = 30)
    private String resourceType;

    private String url;

    @Column(name = "file_key")
    private String fileKey;

    @Column(nullable = false)
    private int position;

    public CourseResource(UUID courseId, String title, String resourceType, int position) {
        this.courseId = courseId;
        this.title = title;
        this.resourceType = resourceType;
        this.position = position;
    }
}
