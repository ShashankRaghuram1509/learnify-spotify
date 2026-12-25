package com.learnify.user.auth;

import com.learnify.common.web.ApiException;
import com.learnify.user.auth.AuthDtos.IssuedTokens;
import com.learnify.user.config.JwtProperties;
import com.learnify.user.domain.RefreshToken;
import com.learnify.user.domain.RefreshTokenRepository;
import com.learnify.user.domain.User;
import com.learnify.user.domain.UserRepository;
import com.nimbusds.jose.jwk.RSAKey;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.oauth2.jose.jws.SignatureAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Issues RS256 access tokens (short-lived) and opaque refresh tokens (long-lived, rotated on every use).
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class TokenService {

    static final Duration RETRY_WINDOW = Duration.ofSeconds(60);
    private static final SecureRandom RANDOM = new SecureRandom();

    private final JwtEncoder jwtEncoder;
    private final RSAKey jwtSigningKey;
    private final JwtProperties properties;
    private final RefreshTokenRepository refreshTokens;
    private final UserRepository users;

    @Transactional
    public IssuedTokens issue(User user) {
        Instant now = Instant.now();
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer(properties.getIssuer())
                .subject(user.getId().toString())
                .issuedAt(now)
                .expiresAt(now.plus(properties.getAccessTokenTtl()))
                .id(UUID.randomUUID().toString())
                .claim("email", user.getEmail())
                .claim("name", user.displayName())
                .claim("roles", user.sortedRoles())
                .build();
        JwsHeader header = JwsHeader.with(SignatureAlgorithm.RS256).keyId(jwtSigningKey.getKeyID()).build();
        String accessToken = jwtEncoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();

        String refreshToken = newOpaqueToken();
        refreshTokens.save(new RefreshToken(user.getId(), sha256(refreshToken), now.plus(properties.getRefreshTokenTtl())));
        return new IssuedTokens(accessToken, refreshToken, properties.getAccessTokenTtl().toSeconds());
    }

    /**
     * Exchanges a refresh token for a new token pair. The old token is revoked. If a revoked token is presented
     * again it was probably stolen, so every token of that user is revoked. A token that was replaced within the last
     * minute is the exception: the app may not have received the answer, or two tabs refreshed together.
     */
    @Transactional(noRollbackFor = ApiException.class)
    public RotationResult rotate(String rawRefreshToken) {
        String hash = sha256(rawRefreshToken);
        UUID userId = refreshTokens.findOwner(hash).orElseThrow(() -> ApiException.unauthorized("Invalid refresh token"));
        // The lock comes first: two uses of one token, or a refresh during a password change, must not both succeed.
        User user = users.findForUpdate(userId)
                .filter(User::isEnabled)
                .orElseThrow(() -> ApiException.unauthorized("Account is not available"));
        Instant now = Instant.now();
        RefreshToken token = refreshTokens.findByTokenHash(hash)
                .orElseThrow(() -> ApiException.unauthorized("Invalid refresh token"));
        if (token.isRevoked() && token.isRetry(now, RETRY_WINDOW)) {
            return new RotationResult(user, issue(user));
        }
        if (token.isRevoked()) {
            int revoked = refreshTokens.revokeAllForUser(token.getUserId(), now);
            log.warn("Revoked refresh token reused for user {}; revoked {} active tokens", token.getUserId(), revoked);
            throw ApiException.unauthorized("Refresh token is no longer valid");
        }
        if (token.isExpired(now)) {
            throw ApiException.unauthorized("Refresh token has expired");
        }
        token.rotate(now);
        return new RotationResult(user, issue(user));
    }

    @Transactional
    public void revoke(String rawRefreshToken) {
        refreshTokens.findByTokenHash(sha256(rawRefreshToken)).ifPresent(token -> token.revoke(Instant.now()));
    }

    @Transactional
    public void revokeAll(UUID userId) {
        refreshTokens.revokeAllForUser(userId, Instant.now());
    }

    @Transactional
    @Scheduled(cron = "${learnify.jwt.cleanup-cron:0 30 3 * * *}")
    public void deleteExpiredTokens() {
        int deleted = refreshTokens.deleteExpiredBefore(Instant.now().minus(Duration.ofDays(7)));
        if (deleted > 0) {
            log.info("Deleted {} expired refresh tokens", deleted);
        }
    }

    static String newOpaqueToken() {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    static String sha256(String value) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 is not available", e);
        }
    }

    public record RotationResult(User user, IssuedTokens tokens) {
    }
}
