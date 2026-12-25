package com.learnify.user.domain;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface RefreshTokenRepository extends JpaRepository<RefreshToken, UUID> {

    Optional<RefreshToken> findByTokenHash(String tokenHash);

    @Query("SELECT t.userId FROM RefreshToken t WHERE t.tokenHash = :hash")
    Optional<UUID> findOwner(@Param("hash") String hash);

    @Modifying
    @Query("""
            UPDATE RefreshToken t SET t.revokedAt = COALESCE(t.revokedAt, :now), t.rotated = false
            WHERE t.userId = :userId AND (t.revokedAt IS NULL OR t.rotated = true)""")
    int revokeAllForUser(@Param("userId") UUID userId, @Param("now") Instant now);

    @Modifying
    @Query("DELETE FROM RefreshToken t WHERE t.expiresAt < :before")
    int deleteExpiredBefore(@Param("before") Instant before);
}
