package com.learnify.assessment.messaging;

import com.learnify.common.messaging.UserDataEraser;
import com.learnify.common.storage.StorageService;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** Marks stay for the course statistics; answers, files and names go. */
@Component
@RequiredArgsConstructor
public class AssessmentDataEraser implements UserDataEraser {

    private final JdbcClient jdbc;
    private final ObjectProvider<StorageService> storage;

    @Override
    public void erase(UUID userId) {
        List<String> files = jdbc.sql("SELECT file_key FROM submissions WHERE student_id = :id AND file_key IS NOT NULL")
                .param("id", userId).query(String.class).list();
        jdbc.sql("""
                UPDATE submissions SET student_name = 'Former student', content = NULL, link_url = NULL, file_key = NULL
                WHERE student_id = :id""").param("id", userId).update();
        storage.ifAvailable(s -> files.forEach(s::delete));
    }
}
