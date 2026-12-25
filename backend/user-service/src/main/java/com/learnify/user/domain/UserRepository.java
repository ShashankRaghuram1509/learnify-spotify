package com.learnify.user.domain;

import jakarta.persistence.LockModeType;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UserRepository extends JpaRepository<User, UUID> {

    Optional<User> findByEmailIgnoreCase(String email);

    boolean existsByEmailIgnoreCase(String email);

    /** Locks the account row, so sign-ins, refreshes and password changes of one user happen one after another. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT u FROM User u WHERE u.id = :id")
    Optional<User> findForUpdate(@Param("id") UUID id);

    @Query("SELECT COUNT(u) > 0 FROM User u JOIN u.roles r WHERE r = :role")
    boolean existsWithRole(@Param("role") String role);

    @Query("SELECT u FROM User u WHERE u.deletedAt IS NULL AND (lower(u.email) LIKE :pattern OR lower(coalesce(u.fullName, '')) LIKE :pattern)")
    Page<User> search(@Param("pattern") String pattern, Pageable pageable);

    @Query("""
            SELECT u FROM User u JOIN u.roles r WHERE r = :role
            AND (lower(u.email) LIKE :pattern OR lower(coalesce(u.fullName, '')) LIKE :pattern)""")
    Page<User> searchByRole(@Param("pattern") String pattern, @Param("role") String role, Pageable pageable);
}
