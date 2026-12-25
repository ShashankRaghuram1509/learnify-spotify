package com.learnify.placement.domain;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface JobRepository extends JpaRepository<Job, UUID> {

    @EntityGraph(attributePaths = "company")
    @Query("""
            SELECT j FROM Job j WHERE j.status = 'active' AND (j.applyBy IS NULL OR j.applyBy >= :today)
            AND (lower(j.title) LIKE :pattern OR lower(j.company.name) LIKE :pattern OR lower(coalesce(j.location, '')) LIKE :pattern)
            AND (:anyType = true OR j.employmentType = :type)""")
    Page<Job> searchOpen(@Param("pattern") String pattern, @Param("anyType") boolean anyType, @Param("type") String type,
                         @Param("today") LocalDate today, Pageable pageable);

    @EntityGraph(attributePaths = "company")
    @Query("SELECT j FROM Job j WHERE lower(j.title) LIKE :pattern OR lower(j.company.name) LIKE :pattern")
    Page<Job> searchAll(@Param("pattern") String pattern, Pageable pageable);

    @EntityGraph(attributePaths = "company")
    @Query("SELECT j FROM Job j WHERE j.id = :id")
    Optional<Job> findWithCompany(@Param("id") UUID id);

    @Query("SELECT j.company.id AS id, COUNT(j) AS count FROM Job j WHERE j.status = 'active' GROUP BY j.company.id")
    List<IdCount> countOpenByCompany();

    boolean existsByCompanyId(UUID companyId);

    interface IdCount {
        UUID getId();

        long getCount();
    }
}
