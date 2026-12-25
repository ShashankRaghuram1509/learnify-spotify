package com.learnify.user.user;

import com.learnify.common.security.AuthUser;
import com.learnify.user.domain.UserRepository;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * Admin actions on accounts check the database, not only the token: a token keeps its roles for up to 15 minutes, and an
 * admin who was just removed must not use that time to restore themselves.
 */
@Component("activeAdmins")
@RequiredArgsConstructor
public class ActiveAdmins {

    private final UserRepository users;

    public boolean contains(String userId) {
        return users.findById(UUID.fromString(userId)).filter(u -> u.isEnabled() && u.getRoles().contains(AuthUser.ADMIN)).isPresent();
    }
}
