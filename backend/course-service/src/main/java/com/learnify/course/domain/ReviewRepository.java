package com.learnify.course.domain;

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

    interface RatingStats {
        UUID getCourseId();

        Double getAverage();

        long getCount();
    }
}
