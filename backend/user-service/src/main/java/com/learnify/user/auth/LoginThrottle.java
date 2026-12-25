package com.learnify.user.auth;

import com.learnify.common.web.ApiException;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Slows down password guessing: after {@value #MAX_FAILURES} failures within 15 minutes an email address cannot sign in
 * for 15 minutes. Addresses without an account are counted too, so the lock does not reveal which ones exist.
 */
@Component
@RequiredArgsConstructor
public class LoginThrottle {

    static final int MAX_FAILURES = 8;

    private final JdbcClient jdbc;

    public void requireAllowed(String email) {
        boolean locked = jdbc.sql("SELECT COUNT(*) FROM login_attempts WHERE email_hash = :hash AND locked_until > now()")
                .param("hash", TokenService.sha256(email)).query(Long.class).single() > 0;
        if (locked) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS,
                    "Too many failed attempts. Try again in 15 minutes, or reset your password");
        }
    }

    public void recordFailure(String email) {
        jdbc.sql("""
                INSERT INTO login_attempts AS a (email_hash, failures) VALUES (:hash, 1)
                ON CONFLICT (email_hash) DO UPDATE SET
                    failures = CASE WHEN a.window_start < now() - interval '15 minutes' THEN 1 ELSE a.failures + 1 END,
                    window_start = CASE WHEN a.window_start < now() - interval '15 minutes' THEN now() ELSE a.window_start END,
                    locked_until = CASE WHEN a.window_start >= now() - interval '15 minutes' AND a.failures + 1 >= :max
                                        THEN now() + interval '15 minutes' END""")
                .param("hash", TokenService.sha256(email)).param("max", MAX_FAILURES).update();
    }

    public void clear(String email) {
        jdbc.sql("DELETE FROM login_attempts WHERE email_hash = :hash").param("hash", TokenService.sha256(email)).update();
    }

    @Scheduled(cron = "${learnify.jwt.cleanup-cron:0 30 3 * * *}")
    public void deleteOld() {
        jdbc.sql("DELETE FROM login_attempts WHERE window_start < now() - interval '1 day'").update();
    }
}
