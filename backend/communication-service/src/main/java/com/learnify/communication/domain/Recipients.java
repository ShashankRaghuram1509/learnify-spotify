package com.learnify.communication.domain;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

/**
 * Who a user id is and how they want to be reached. Rows come from events and from the access tokens this service
 * sees, so notifications need no call to user-service.
 */
@Repository
@RequiredArgsConstructor
public class Recipients {

    private final JdbcClient jdbc;

    @Transactional
    public void remember(UUID userId, String email, String fullName) {
        jdbc.sql("""
                INSERT INTO recipients (id, email, full_name) VALUES (:id, :email, :name)
                ON CONFLICT (id) DO UPDATE SET email = COALESCE(EXCLUDED.email, recipients.email),
                    full_name = COALESCE(EXCLUDED.full_name, recipients.full_name), updated_at = now()
                WHERE recipients.email IS DISTINCT FROM COALESCE(EXCLUDED.email, recipients.email)
                   OR recipients.full_name IS DISTINCT FROM COALESCE(EXCLUDED.full_name, recipients.full_name)""")
                .param("id", userId).param("email", email).param("name", fullName).update();
    }

    @Transactional(readOnly = true)
    public Optional<Recipient> find(UUID userId) {
        return jdbc.sql("SELECT id, email, full_name, email_enabled, push_enabled FROM recipients WHERE id = :id")
                .param("id", userId)
                .query((rs, row) -> new Recipient(rs.getObject("id", UUID.class), rs.getString("email"),
                        rs.getString("full_name"), rs.getBoolean("email_enabled"), rs.getBoolean("push_enabled")))
                .optional();
    }

    @Transactional
    public void updatePreferences(UUID userId, boolean emailEnabled, boolean pushEnabled) {
        jdbc.sql("UPDATE recipients SET email_enabled = :email, push_enabled = :push, updated_at = now() WHERE id = :id")
                .param("id", userId).param("email", emailEnabled).param("push", pushEnabled).update();
    }

    /** A phone belongs to whoever signed in on it last. */
    @Transactional
    public void registerDevice(UUID userId, String token, String platform) {
        jdbc.sql("""
                INSERT INTO push_devices (id, user_id, token, platform) VALUES (:id, :userId, :token, :platform)
                ON CONFLICT (token) DO UPDATE SET user_id = EXCLUDED.user_id, platform = EXCLUDED.platform, updated_at = now()""")
                .param("id", UUID.randomUUID()).param("userId", userId).param("token", token).param("platform", platform).update();
    }

    @Transactional
    public void removeDevice(UUID userId, String token) {
        jdbc.sql("DELETE FROM push_devices WHERE user_id = :userId AND token = :token")
                .param("userId", userId).param("token", token).update();
    }

    @Transactional
    public void removeDevice(String token) {
        jdbc.sql("DELETE FROM push_devices WHERE token = :token").param("token", token).update();
    }

    @Transactional(readOnly = true)
    public List<String> deviceTokens(UUID userId) {
        return jdbc.sql("SELECT token FROM push_devices WHERE user_id = :userId ORDER BY updated_at DESC LIMIT 10")
                .param("userId", userId).query(String.class).list();
    }

    public record Recipient(UUID id, String email, String fullName, boolean emailEnabled, boolean pushEnabled) {
    }
}
