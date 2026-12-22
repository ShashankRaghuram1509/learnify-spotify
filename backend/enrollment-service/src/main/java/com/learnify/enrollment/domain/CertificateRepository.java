package com.learnify.enrollment.domain;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CertificateRepository extends JpaRepository<Certificate, UUID> {

    Optional<Certificate> findByEnrollmentId(UUID enrollmentId);

    List<Certificate> findByEnrollmentIdIn(Collection<UUID> enrollmentIds);

    List<Certificate> findByStudentIdOrderByIssuedAtDesc(UUID studentId);

    Optional<Certificate> findByCertificateNumber(String certificateNumber);

    boolean existsByCertificateNumber(String certificateNumber);
}
