package com.learnify.placement.domain;

import jakarta.persistence.LockModeType;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Limit;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ApplicationRepository extends JpaRepository<Application, UUID> {

    @EntityGraph(attributePaths = {"job", "job.company"})
    List<Application> findByStudentIdOrderByCreatedAtDesc(UUID studentId);

    @EntityGraph(attributePaths = {"job", "job.company"})
    @Query("SELECT a FROM Application a WHERE a.id = :id")
    Optional<Application> findWithJob(@Param("id") UUID id);

    @Query("SELECT a.id FROM Application a WHERE a.job.id = :jobId AND a.studentId = :studentId")
    Optional<UUID> findId(@Param("jobId") UUID jobId, @Param("studentId") UUID studentId);

    List<Application> findByStudentIdAndJobIdIn(UUID studentId, Collection<UUID> jobIds);

    boolean existsByJobId(UUID jobId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT a FROM Application a WHERE a.id = :id")
    Optional<Application> findForUpdate(@Param("id") UUID id);

    @EntityGraph(attributePaths = {"job", "job.company"})
    @Query("""
            SELECT a FROM Application a WHERE (:anyStatus = true OR a.status = :status) AND (:anyJob = true OR a.job.id = :jobId)""")
    Page<Application> search(@Param("anyStatus") boolean anyStatus, @Param("status") String status,
                             @Param("anyJob") boolean anyJob, @Param("jobId") UUID jobId, Pageable pageable);

    @EntityGraph(attributePaths = {"job", "job.company"})
    @Query("SELECT a FROM Application a WHERE a.studentId IN :studentIds AND a.status <> 'withdrawn' ORDER BY a.createdAt DESC")
    List<Application> findOfStudents(@Param("studentIds") Collection<UUID> studentIds, Limit limit);

    @Query("SELECT a.job.id AS id, COUNT(a) AS count FROM Application a WHERE a.status <> 'withdrawn' AND a.job.id IN :jobIds GROUP BY a.job.id")
    List<JobRepository.IdCount> countByJob(@Param("jobIds") Collection<UUID> jobIds);
}
