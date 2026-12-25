package com.learnify.ai.chat;

import com.learnify.ai.model.AiProperties;
import com.learnify.common.web.ApiException;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Counts questions per person and day (Indian time), so one account cannot run up the AI bill. */
@Component
@RequiredArgsConstructor
@Transactional
public class UsageLimiter {

    private static final String TODAY = "(now() AT TIME ZONE 'Asia/Kolkata')::date";

    private final JdbcClient jdbc;
    private final AiProperties properties;

    /** Takes one question from today's allowance; fails with 429 when it is used up. */
    public void take(UUID userId) {
        int updated = jdbc.sql("INSERT INTO ai_usage (user_id, day, questions) VALUES (:user, " + TODAY + ", 1) "
                        + "ON CONFLICT (user_id, day) DO UPDATE SET questions = ai_usage.questions + 1 WHERE ai_usage.questions < :limit")
                .param("user", userId).param("limit", properties.getDailyLimit()).update();
        if (updated == 0) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "You asked " + properties.getDailyLimit()
                    + " questions today, which is the daily limit. Come back tomorrow");
        }
    }

    /** Gives a question back when no answer came. */
    public void giveBack(UUID userId) {
        jdbc.sql("UPDATE ai_usage SET questions = GREATEST(questions - 1, 0) WHERE user_id = :user AND day = " + TODAY)
                .param("user", userId).update();
    }

    public void recordTokens(UUID userId, long input, long output) {
        jdbc.sql("UPDATE ai_usage SET input_tokens = input_tokens + :input, output_tokens = output_tokens + :output "
                + "WHERE user_id = :user AND day = " + TODAY).param("user", userId).param("input", input).param("output", output).update();
    }

    @Transactional(readOnly = true)
    public int usedToday(UUID userId) {
        return jdbc.sql("SELECT questions FROM ai_usage WHERE user_id = :user AND day = " + TODAY).param("user", userId)
                .query(Integer.class).optional().orElse(0);
    }
}
