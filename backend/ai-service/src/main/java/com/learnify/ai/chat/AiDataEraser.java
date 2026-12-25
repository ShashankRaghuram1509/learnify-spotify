package com.learnify.ai.chat;

import com.learnify.common.messaging.UserDataEraser;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class AiDataEraser implements UserDataEraser {

    private final JdbcClient jdbc;

    @Override
    public void erase(UUID userId) {
        jdbc.sql("DELETE FROM conversations WHERE user_id = :id").param("id", userId).update();
        jdbc.sql("DELETE FROM ai_usage WHERE user_id = :id").param("id", userId).update();
    }
}
