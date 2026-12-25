package com.learnify.enrollment.messaging;

import com.learnify.common.messaging.UserDataEraser;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class EnrollmentDataEraser implements UserDataEraser {

    private final JdbcClient jdbc;

    @Override
    public void erase(UUID userId) {
        jdbc.sql("UPDATE enrollments SET student_name = 'Former student' WHERE student_id = :id").param("id", userId).update();
        jdbc.sql("UPDATE certificates SET student_name = 'Former student' WHERE student_id = :id").param("id", userId).update();
    }
}
