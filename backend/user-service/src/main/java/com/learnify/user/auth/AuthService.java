package com.learnify.user.auth;

import com.learnify.common.events.Events;
import com.learnify.common.events.UserRegisteredEvent;
import com.learnify.common.messaging.OutboxService;
import com.learnify.common.security.AuthUser;
import com.learnify.common.web.ApiException;
import com.learnify.user.auth.AuthDtos.AuthResponse;
import com.learnify.user.auth.AuthDtos.IssuedTokens;
import com.learnify.user.auth.AuthDtos.LoginRequest;
import com.learnify.user.auth.AuthDtos.RegisterRequest;
import com.learnify.user.domain.User;
import com.learnify.user.domain.UserRepository;
import com.learnify.user.user.UserDtos.UserResponse;
import java.time.Instant;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final TokenService tokenService;
    private final OutboxService outbox;

    /** Hash checked when the email is unknown, so response time does not reveal which emails exist. */
    private String dummyHash;

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        User user = createUser(request.email(), request.password(), request.fullName(), AuthUser.STUDENT);
        return toResponse(user, tokenService.issue(user));
    }

    /** Creates an account and publishes {@code user.registered}. Used by sign-up and by admins creating instructors. */
    @Transactional
    public User createUser(String email, String password, String fullName, String role) {
        String normalizedEmail = normalizeEmail(email);
        if (users.existsByEmailIgnoreCase(normalizedEmail)) {
            throw ApiException.conflict("An account with this email already exists");
        }
        User user = users.save(new User(normalizedEmail, passwordEncoder.encode(password), fullName.trim(), Set.of(role)));
        outbox.enqueue(Events.USER_REGISTERED, new UserRegisteredEvent(
                UUID.randomUUID(), user.getId(), user.getEmail(), user.getFullName(), role, Instant.now()));
        return user;
    }

    @Transactional
    public AuthResponse login(LoginRequest request) {
        User user = users.findByEmailIgnoreCase(normalizeEmail(request.email())).orElse(null);
        if (user == null) {
            passwordEncoder.matches(request.password(), dummyHash());
            throw ApiException.unauthorized("Invalid email or password");
        }
        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw ApiException.unauthorized("Invalid email or password");
        }
        if (!user.isEnabled()) {
            throw ApiException.forbidden("This account has been disabled");
        }
        return toResponse(user, tokenService.issue(user));
    }

    public AuthResponse refresh(String refreshToken) {
        TokenService.RotationResult result = tokenService.rotate(refreshToken);
        return toResponse(result.user(), result.tokens());
    }

    public void logout(String refreshToken) {
        tokenService.revoke(refreshToken);
    }

    static String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private AuthResponse toResponse(User user, IssuedTokens tokens) {
        return new AuthResponse(tokens.accessToken(), tokens.refreshToken(), "Bearer", tokens.expiresIn(),
                UserResponse.from(user, Instant.now()));
    }

    private String dummyHash() {
        if (dummyHash == null) {
            dummyHash = passwordEncoder.encode(UUID.randomUUID().toString());
        }
        return dummyHash;
    }
}
