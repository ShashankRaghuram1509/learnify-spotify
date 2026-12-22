package com.learnify.assessment.domain;

import jakarta.persistence.LockModeType;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TestBlockRepository extends JpaRepository<TestBlock, UUID> {

    Optional<TestBlock> findByStudentIdAndAssignmentId(UUID studentId, UUID assignmentId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT b FROM TestBlock b WHERE b.studentId = :studentId AND b.assignmentId = :assignmentId")
    Optional<TestBlock> findForUpdate(@Param("studentId") UUID studentId, @Param("assignmentId") UUID assignmentId);

    List<TestBlock> findByStudentIdAndAssignmentIdIn(UUID studentId, Collection<UUID> assignmentIds);
}
