package com.learnify.course.domain;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ReviewRepository extends JpaRepository<Review, UUID> {

    Optional<Review> findByCourseIdAndUserId(UUID courseId, UUID userId);

    Optional<Review> findByIdAndCourseId(UUID id, UUID courseId);

    Page<Review> findByCourseId(UUID courseId, Pageable pageable);

    @Query("""
            SELECT r.courseId AS courseId, AVG(r.rating) AS average, COUNT(r) AS count
            FROM Review r WHERE r.courseId IN :courseIds GROUP BY r.courseId""")
    List<RatingStats> statsFor(@Param("courseIds") Collection<UUID> courseIds);

    @Query("""
            SELECT r.id AS id, r.courseId AS courseId, c.title AS courseTitle, c.teacherName AS teacherName,
                   r.userName AS userName, r.rating AS rating, r.comment AS comment, r.createdAt AS createdAt
            FROM Review r JOIN Course c ON c.id = r.courseId WHERE r.rating <= :maxRating""")
    Page<ReviewWithCourse> findAllForAdmin(@Param("maxRating") int maxRating, Pageable pageable);

    interface ReviewWithCourse {
        UUID getId();

        UUID getCourseId();

        String getCourseTitle();

        String getTeacherName();

        String getUserName();

        int getRating();

        String getComment();

        Instant getCreatedAt();
    }

    interface RatingStats {
        UUID getCourseId();

        Double getAverage();

        long getCount();
    }
}
