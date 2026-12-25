package com.learnify.placement.domain;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RecommendationRepository extends JpaRepository<Recommendation, UUID> {

    List<Recommendation> findByApplicationIdOrderByCreatedAtAsc(UUID applicationId);

    List<Recommendation> findByApplicationIdInOrderByCreatedAtAsc(Collection<UUID> applicationIds);

    Optional<Recommendation> findByApplicationIdAndTeacherId(UUID applicationId, UUID teacherId);
}
