package com.learnify.course.messaging;

import com.learnify.common.messaging.UserDataEraser;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** Courses stay for the students who enrolled; a rating still counts without the reviewer's name and words. */
@Component
@RequiredArgsConstructor
public class CourseDataEraser implements UserDataEraser {

    private final JdbcClient jdbc;

    @Override
    public void erase(UUID userId) {
        jdbc.sql("UPDATE reviews SET user_name = 'Former student', comment = NULL WHERE user_id = :id").param("id", userId).update();
        jdbc.sql("UPDATE courses SET teacher_name = 'Former teacher' WHERE teacher_id = :id").param("id", userId).update();
    }
}
