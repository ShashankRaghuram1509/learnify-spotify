package com.learnify.user.user;

import com.learnify.common.events.Events;
import com.learnify.common.events.UserDeletedEvent;
import com.learnify.common.messaging.OutboxService;
import com.learnify.common.security.AuthUser;
import com.learnify.common.web.ApiException;
import com.learnify.user.auth.TokenService;
import com.learnify.user.domain.User;
import com.learnify.user.domain.UserRepository;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Lets people close their account, which both app stores require. The row stays, without personal data, because payments
 * and certificates of other services refer to its id. Other services erase what they hold when they receive the event.
 */
@Service
@RequiredArgsConstructor
public class AccountDeletionService {

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final TokenService tokenService;
    private final OutboxService outbox;
    private final JdbcClient jdbc;

    @Transactional
    public void delete(UUID userId, String password) {
        User user = users.findForUpdate(userId).orElseThrow(() -> ApiException.notFound("User not found"));
        if (!passwordEncoder.matches(password, user.getPasswordHash())) {
            throw ApiException.badRequest("The password is incorrect");
        }
        if (user.getRoles().contains(AuthUser.ADMIN)) {
            throw ApiException.conflict("Another admin must remove your admin role before you can close this account");
        }
        user.erase();
        tokenService.revokeAll(userId);
        jdbc.sql("DELETE FROM password_resets WHERE user_id = :id").param("id", userId).update();
        outbox.enqueue(Events.USER_DELETED, new UserDeletedEvent(UUID.randomUUID(), userId, user.getDeletedAt()));
    }
}
