package com.learnify.communication.notify;

import com.learnify.common.messaging.UserDataEraser;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** The other person in a chat keeps the conversation, but the deleted user's words and name are gone. */
@Component
@RequiredArgsConstructor
public class CommunicationDataEraser implements UserDataEraser {

    private final JdbcClient jdbc;

    @Override
    public void erase(UUID userId) {
        String email = jdbc.sql("SELECT email FROM recipients WHERE id = :id").param("id", userId).query(String.class).optional().orElse(null);
        run("DELETE FROM notifications WHERE user_id = :id", userId);
        run("DELETE FROM push_devices WHERE user_id = :id", userId);
        run("DELETE FROM recipients WHERE id = :id", userId);
        run("UPDATE chat_messages SET body = '(deleted)' WHERE sender_id = :id", userId);
        run("UPDATE conversations SET student_name = 'Former student' WHERE student_id = :id", userId);
        run("UPDATE conversations SET teacher_name = 'Former teacher' WHERE teacher_id = :id", userId);
        run("UPDATE conversations SET last_message_preview = '(deleted)' WHERE last_sender_id = :id", userId);
        run("""
                UPDATE live_sessions SET status = 'cancelled', cancel_reason = 'The account was closed'
                WHERE (student_id = :id OR teacher_id = :id) AND status IN ('requested', 'scheduled')""", userId);
        run("UPDATE live_sessions SET student_name = 'Former student' WHERE student_id = :id", userId);
        run("UPDATE live_sessions SET teacher_name = 'Former teacher' WHERE teacher_id = :id", userId);
        if (email != null) {
            jdbc.sql("DELETE FROM deliveries WHERE channel = 'email' AND lower(target) = lower(:email)").param("email", email).update();
        }
    }

    private void run(String sql, UUID userId) {
        jdbc.sql(sql).param("id", userId).update();
    }
}
