package com.learnify.course.domain;

import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CourseRepository extends JpaRepository<Course, UUID> {

    @Query("""
            SELECT c FROM Course c WHERE c.published = true
            AND (lower(c.title) LIKE :pattern OR lower(coalesce(c.description, '')) LIKE :pattern)
            AND (:anyPricing = true OR c.premium = :premium)""")
    Page<Course> searchPublished(@Param("pattern") String pattern, @Param("anyPricing") boolean anyPricing,
                                 @Param("premium") boolean premium, Pageable pageable);

    @Query("""
            SELECT c FROM Course c JOIN c.categories category WHERE c.published = true AND category.id = :categoryId
            AND (lower(c.title) LIKE :pattern OR lower(coalesce(c.description, '')) LIKE :pattern)
            AND (:anyPricing = true OR c.premium = :premium)""")
    Page<Course> searchPublishedInCategory(@Param("pattern") String pattern, @Param("categoryId") UUID categoryId,
                                           @Param("anyPricing") boolean anyPricing, @Param("premium") boolean premium,
                                           Pageable pageable);

    @Query("SELECT c FROM Course c WHERE lower(c.title) LIKE :pattern OR lower(coalesce(c.teacherName, '')) LIKE :pattern")
    Page<Course> searchAll(@Param("pattern") String pattern, Pageable pageable);

    List<Course> findByTeacherIdOrderByCreatedAtDesc(UUID teacherId);
}
