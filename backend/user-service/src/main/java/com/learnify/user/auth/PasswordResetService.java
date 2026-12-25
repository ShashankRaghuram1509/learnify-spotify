package com.learnify.user.auth;

import com.learnify.common.events.Events;
import com.learnify.common.events.PasswordResetRequestedEvent;
import com.learnify.common.messaging.OutboxService;
import com.learnify.common.web.ApiException;
import com.learnify.user.domain.User;
import com.learnify.user.domain.UserRepository;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Locale;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * "Forgot password": emails a 6-digit code that works once, for 15 minutes and at most 5 tries. An account gets at most
 * 5 codes a day, so the code cannot be guessed by asking for new ones.
 */
@Service
@RequiredArgsConstructor
public class PasswordResetService {

    static final Duration CODE_TTL = Duration.ofMinutes(15);
    static final int MAX_ATTEMPTS = 5;
    static final int MAX_CODES_PER_DAY = 5;
    private static final String WRONG_CODE = "That code is wrong or has expired. Ask for a new one";
    private static final SecureRandom RANDOM = new SecureRandom();

    private final UserRepository users;
    private final JdbcClient jdbc;
    private final OutboxService outbox;
    private final PasswordEncoder passwordEncoder;
    private final TokenService tokenService;
    private final LoginThrottle loginThrottle;
    private final TransactionTemplate tx;

    /** Never says whether the email has an account. */
    @Transactional
    public void requestCode(String email) {
        User user = users.findByEmailIgnoreCase(AuthService.normalizeEmail(email)).filter(User::isEnabled).orElse(null);
        if (user == null) {
            return;
        }
        String code = String.format(Locale.ROOT, "%06d", RANDOM.nextInt(1_000_000));
        Instant expiresAt = Instant.now().plus(CODE_TTL);
        int stored = jdbc.sql("""
                INSERT INTO password_resets AS r (user_id, code_hash, expires_at, last_sent_at, window_start)
                VALUES (:userId, :hash, :expiresAt, now(), now())
                ON CONFLICT (user_id) DO UPDATE SET code_hash = EXCLUDED.code_hash, expires_at = EXCLUDED.expires_at,
                    attempts = 0, last_sent_at = now(),
                    sent_count = CASE WHEN r.window_start < now() - interval '1 day' THEN 1 ELSE r.sent_count + 1 END,
                    window_start = CASE WHEN r.window_start < now() - interval '1 day' THEN now() ELSE r.window_start END
                WHERE r.last_sent_at < now() - interval '1 minute'
                  AND (r.sent_count < :maxCodes OR r.window_start < now() - interval '1 day')""")
                .param("userId", user.getId()).param("hash", hash(user.getId(), code))
                .param("expiresAt", expiresAt.atOffset(ZoneOffset.UTC)).param("maxCodes", MAX_CODES_PER_DAY).update();
        if (stored == 1) {
            outbox.enqueue(Events.PASSWORD_RESET_REQUESTED, new PasswordResetRequestedEvent(UUID.randomUUID(), user.getId(),
                    user.getEmail(), user.getFullName(), code, expiresAt));
        }
    }

    /** Sets the new password and signs the user out everywhere. */
    public void reset(String email, String code, String newPassword) {
        User user = users.findByEmailIgnoreCase(AuthService.normalizeEmail(email)).filter(User::isEnabled)
                .orElseThrow(() -> ApiException.badRequest(WRONG_CODE));
        String newHash = passwordEncoder.encode(newPassword);
        boolean accepted = Boolean.TRUE.equals(tx.execute(status -> {
            // Counting the try and checking the code in one statement means parallel guesses cannot exceed the limit.
            String expected = jdbc.sql("""
                    UPDATE password_resets SET attempts = attempts + 1
                    WHERE user_id = :userId AND code_hash IS NOT NULL AND attempts < :max AND expires_at > now()
                    RETURNING code_hash""")
                    .param("userId", user.getId()).param("max", MAX_ATTEMPTS).query(String.class).optional().orElse(null);
            if (expected == null || !MessageDigest.isEqual(expected.getBytes(StandardCharsets.US_ASCII),
                    hash(user.getId(), code.trim()).getBytes(StandardCharsets.US_ASCII))) {
                return false;
            }
            jdbc.sql("UPDATE password_resets SET code_hash = NULL WHERE user_id = :userId").param("userId", user.getId()).update();
            users.findForUpdate(user.getId()).orElseThrow().setPasswordHash(newHash);
            tokenService.revokeAll(user.getId());
            loginThrottle.clear(user.getEmail());
            return true;
        }));
        if (!accepted) {
            throw ApiException.badRequest(WRONG_CODE);
        }
    }

    private static String hash(UUID userId, String code) {
        return TokenService.sha256(userId + ":" + code);
    }
}
