package com.learnify.placement.messaging;

import com.learnify.common.messaging.UserDataEraser;
import com.learnify.common.storage.StorageService;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class PlacementDataEraser implements UserDataEraser {

    private final JdbcClient jdbc;
    private final ObjectProvider<StorageService> storage;

    @Override
    public void erase(UUID userId) {
        List<String> files = jdbc.sql("SELECT resume_key FROM applications WHERE student_id = :id AND resume_key IS NOT NULL")
                .param("id", userId).query(String.class).list();
        jdbc.sql("DELETE FROM applications WHERE student_id = :id").param("id", userId).update();
        jdbc.sql("DELETE FROM saved_jobs WHERE student_id = :id").param("id", userId).update();
        jdbc.sql("UPDATE recommendations SET teacher_name = 'Former teacher' WHERE teacher_id = :id").param("id", userId).update();
        storage.ifAvailable(s -> files.forEach(s::delete));
    }
}
