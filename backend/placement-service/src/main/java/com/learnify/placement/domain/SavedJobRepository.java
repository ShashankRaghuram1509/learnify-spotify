package com.learnify.placement.domain;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SavedJobRepository extends JpaRepository<SavedJob, UUID> {

    List<SavedJob> findByStudentIdOrderByCreatedAtDesc(UUID studentId);

    Optional<SavedJob> findByStudentIdAndSourceAndExternalId(UUID studentId, String source, String externalId);

    long countByStudentId(UUID studentId);

    Optional<SavedJob> findByIdAndStudentId(UUID id, UUID studentId);
}
