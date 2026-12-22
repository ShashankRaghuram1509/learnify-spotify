package com.learnify.user.seed;

import com.learnify.common.security.AuthUser;
import com.learnify.user.domain.User;
import com.learnify.user.domain.UserRepository;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

/**
 * Creates the first admin of a new environment and, for local development, demo accounts whose ids match the
 * demo courses seeded by course-service.
 */
@Slf4j
@Component
@RequiredArgsConstructor
@EnableConfigurationProperties(SeedProperties.class)
public class DataSeeder implements ApplicationRunner {

    public static final UUID DEMO_ADMIN_ID = UUID.fromString("00000000-0000-4000-8000-000000000001");
    public static final UUID DEMO_TEACHER_ID = UUID.fromString("00000000-0000-4000-8000-000000000002");
    public static final UUID DEMO_STUDENT_ID = UUID.fromString("00000000-0000-4000-8000-000000000003");

    private final SeedProperties properties;
    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (StringUtils.hasText(properties.getBootstrapAdminEmail()) && StringUtils.hasText(properties.getBootstrapAdminPassword())) {
            String email = properties.getBootstrapAdminEmail().trim().toLowerCase(Locale.ROOT);
            if (!users.existsByEmailIgnoreCase(email)) {
                users.save(new User(email, passwordEncoder.encode(properties.getBootstrapAdminPassword()), "Administrator",
                        Set.of(AuthUser.ADMIN)));
                log.info("Created bootstrap admin account {}", email);
            }
        }
        if (properties.isDemoData()) {
            if (!StringUtils.hasText(properties.getDemoPassword())) {
                log.warn("learnify.seed.demo-data is on but no demo password is set; skipping demo accounts");
                return;
            }
            seed(DEMO_ADMIN_ID, "admin@learnify.test", "Demo Admin", AuthUser.ADMIN);
            seed(DEMO_TEACHER_ID, "teacher@learnify.test", "Demo Teacher", AuthUser.TEACHER);
            seed(DEMO_STUDENT_ID, "student@learnify.test", "Demo Student", AuthUser.STUDENT);
        }
    }

    private void seed(UUID id, String email, String name, String role) {
        if (users.existsById(id) || users.existsByEmailIgnoreCase(email)) {
            return;
        }
        users.save(new User(email, passwordEncoder.encode(properties.getDemoPassword()), name, Set.of(role)).withFixedId(id));
        log.info("Created demo {} account {}", role, email);
    }
}
