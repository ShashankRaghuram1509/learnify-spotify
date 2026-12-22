package com.learnify.user.user;

import com.learnify.common.security.AuthUser;
import com.learnify.common.web.ApiException;
import com.learnify.user.auth.TokenService;
import com.learnify.user.domain.User;
import com.learnify.user.domain.UserRepository;
import com.learnify.user.user.UserDtos.ChangePasswordRequest;
import com.learnify.user.user.UserDtos.UpdateProfileRequest;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

@Slf4j
@Service
@RequiredArgsConstructor
public class UserService {

    static final Duration SUBSCRIPTION_LENGTH = Duration.ofDays(365);

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final TokenService tokenService;

    @Transactional(readOnly = true)
    public User get(UUID id) {
        return users.findById(id).orElseThrow(() -> ApiException.notFound("User not found"));
    }

    @Transactional
    public User updateProfile(UUID id, UpdateProfileRequest request) {
        User user = get(id);
        if (request.fullName() != null) {
            user.setFullName(request.fullName().trim());
        }
        if (request.phone() != null) {
            user.setPhone(blankToNull(request.phone()));
        }
        if (request.avatarUrl() != null) {
            user.setAvatarUrl(blankToNull(request.avatarUrl()));
        }
        if (request.college() != null) {
            user.setCollege(blankToNull(request.college()));
        }
        if (request.address() != null) {
            user.setAddress(blankToNull(request.address()));
        }
        if (request.experienceLevel() != null) {
            user.setExperienceLevel(blankToNull(request.experienceLevel()));
        }
        if (request.interests() != null) {
            user.setInterests(new ArrayList<>(request.interests().stream().map(String::trim).distinct().toList()));
        }
        if (request.linkedinUrl() != null) {
            user.setLinkedinUrl(blankToNull(request.linkedinUrl()));
        }
        if (request.resumeUrl() != null) {
            user.setResumeUrl(blankToNull(request.resumeUrl()));
        }
        if (request.resumeText() != null) {
            user.setResumeText(blankToNull(request.resumeText()));
        }
        return user;
    }

    @Transactional
    public void changePassword(UUID id, ChangePasswordRequest request) {
        User user = get(id);
        if (!passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw ApiException.badRequest("Current password is incorrect");
        }
        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        tokenService.revokeAll(id);
    }

    @Transactional(readOnly = true)
    public List<User> findAll(Collection<UUID> ids) {
        return users.findAllById(ids);
    }

    /**
     * Activates or extends a subscription after a verified payment. Renewing the same plan extends the current
     * period; switching plans starts a new one-year period today.
     */
    @Transactional
    public void activateSubscription(UUID userId, String planName, Instant paidAt) {
        User user = users.findById(userId).orElse(null);
        if (user == null) {
            log.warn("Payment received for unknown user {}", userId);
            return;
        }
        Instant start = paidAt == null ? Instant.now() : paidAt;
        if (planName.equals(user.getSubscriptionTier()) && user.getSubscriptionExpiresAt() != null
                && user.getSubscriptionExpiresAt().isAfter(start)) {
            start = user.getSubscriptionExpiresAt();
        }
        user.setSubscriptionTier(planName);
        user.setSubscriptionExpiresAt(start.plus(SUBSCRIPTION_LENGTH));
        log.info("Activated {} subscription for user {} until {}", planName, userId, user.getSubscriptionExpiresAt());
    }

    @Transactional(readOnly = true)
    public Page<User> search(String query, String role, Pageable pageable) {
        String pattern = "%" + (query == null ? "" : query.trim().toLowerCase(Locale.ROOT)) + "%";
        return StringUtils.hasText(role) ? users.searchByRole(pattern, role, pageable) : users.search(pattern, pageable);
    }

    @Transactional
    public User updateRoles(UUID id, Set<String> roles, AuthUser actor) {
        User user = get(id);
        if (actor.id().equals(id) && !roles.contains(AuthUser.ADMIN)) {
            throw ApiException.badRequest("You cannot remove your own admin role");
        }
        user.setRoles(new HashSet<>(roles));
        tokenService.revokeAll(id);
        return user;
    }

    @Transactional
    public User updateStatus(UUID id, boolean enabled, AuthUser actor) {
        User user = get(id);
        if (actor.id().equals(id) && !enabled) {
            throw ApiException.badRequest("You cannot disable your own account");
        }
        user.setEnabled(enabled);
        if (!enabled) {
            tokenService.revokeAll(id);
        }
        return user;
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
