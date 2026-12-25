package com.learnify.user.domain;

import com.learnify.common.persistence.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/**
 * A refresh token, stored only as a SHA-256 hash. Each refresh rotates the token; presenting a revoked
 * token again revokes all of the user's tokens (reuse detection).
 */
@Getter
@Entity
@Table(name = "refresh_tokens")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class RefreshToken extends BaseEntity {

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "token_hash", nullable = false, length = 64)
    private String tokenHash;

    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;

    @Column(name = "revoked_at")
    private Instant revokedAt;

    /** Revoked because it was exchanged for a new one, as opposed to signing out. */
    @Column(nullable = false)
    private boolean rotated;

    public RefreshToken(UUID userId, String tokenHash, Instant expiresAt) {
        this.userId = userId;
        this.tokenHash = tokenHash;
        this.expiresAt = expiresAt;
    }

    public boolean isRevoked() {
        return revokedAt != null;
    }

    public boolean isExpired(Instant now) {
        return !expiresAt.isAfter(now);
    }

    /** Signs this session out. A token that was just rotated loses its retry window too. */
    public void revoke(Instant now) {
        rotated = false;
        if (revokedAt == null) {
            revokedAt = now;
        }
    }

    public void rotate(Instant now) {
        rotated = true;
        revokedAt = now;
    }

    /** Whether the token was replaced so recently that using it again is a retry, not theft. */
    public boolean isRetry(Instant now, Duration window) {
        return rotated && revokedAt.plus(window).isAfter(now);
    }
}
