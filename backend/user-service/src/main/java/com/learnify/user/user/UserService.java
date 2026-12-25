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
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.util.StringUtils;

@Slf4j
@Service
@RequiredArgsConstructor
public class UserService {

    static final Duration SUBSCRIPTION_LENGTH = Duration.ofDays(365);

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final TokenService tokenService;
    private final TransactionTemplate tx;

    @Transactional(readOnly = true)
    public User get(UUID id) {
        return users.findById(id).orElseThrow(() -> ApiException.notFound("User not found"));
    }

    @Transactional
    public User updateProfile(UUID id, UpdateProfileRequest request) {
        User user = lock(id);
        if (request.fullName() != null) {
            user.setFullName(request.fullName().trim());
        }
        if (request.phone() != null) {
            user.setPhone(blankToNull(request.phone()));
        }
        if (request.avatarUrl() != null) {
            user.setAvatarUrl(webLink(request.avatarUrl(), "avatarUrl"));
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
            user.setLinkedinUrl(webLink(request.linkedinUrl(), "linkedinUrl"));
        }
        if (request.resumeUrl() != null) {
            user.setResumeUrl(webLink(request.resumeUrl(), "resumeUrl"));
        }
        if (request.resumeText() != null) {
            user.setResumeText(blankToNull(request.resumeText()));
        }
        return user;
    }

    /** Hashing is slow on purpose, so it happens before the account row is locked. */
    public void changePassword(UUID id, ChangePasswordRequest request) {
        String currentHash = get(id).getPasswordHash();
        if (!passwordEncoder.matches(request.currentPassword(), currentHash)) {
            throw ApiException.badRequest("Current password is incorrect");
        }
        String newHash = passwordEncoder.encode(request.newPassword());
        tx.executeWithoutResult(status -> {
            User user = lock(id);
            if (!user.getPasswordHash().equals(currentHash)) {
                throw ApiException.conflict("Your password was just changed somewhere else");
            }
            user.setPasswordHash(newHash);
            tokenService.revokeAll(id);
        });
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
        User user = users.findForUpdate(userId).orElse(null);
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

    /** Takes back the year that a refunded plan payment added. */
    @Transactional
    public void refundSubscription(UUID userId, String planName) {
        users.findForUpdate(userId)
                .filter(u -> planName.equals(u.getSubscriptionTier()) && u.getSubscriptionExpiresAt() != null)
                .ifPresent(user -> {
                    Instant now = Instant.now();
                    Instant expiresAt = user.getSubscriptionExpiresAt().minus(SUBSCRIPTION_LENGTH);
                    if (user.getSubscriptionExpiresAt().isAfter(now)) {
                        user.setSubscriptionExpiresAt(expiresAt.isAfter(now) ? expiresAt : now);
                    }
                    log.info("Refunded {} subscription of user {}; it now ends {}", planName, userId, user.getSubscriptionExpiresAt());
                });
    }

    @Transactional(readOnly = true)
    public Page<User> search(String query, String role, Pageable pageable) {
        String pattern = "%" + (query == null ? "" : query.trim().toLowerCase(Locale.ROOT)) + "%";
        return StringUtils.hasText(role) ? users.searchByRole(pattern, role, pageable) : users.search(pattern, pageable);
    }

    @Transactional
    public User updateRoles(UUID id, Set<String> roles, AuthUser actor) {
        User user = lock(id);
        if (actor.id().equals(id) && !roles.contains(AuthUser.ADMIN)) {
            throw ApiException.badRequest("You cannot remove your own admin role");
        }
        user.setRoles(new HashSet<>(roles));
        tokenService.revokeAll(id);
        return user;
    }

    @Transactional
    public User updateStatus(UUID id, boolean enabled, AuthUser actor) {
        User user = lock(id);
        if (user.getDeletedAt() != null) {
            throw ApiException.conflict("This account was closed by its owner");
        }
        if (actor.id().equals(id) && !enabled) {
            throw ApiException.badRequest("You cannot disable your own account");
        }
        user.setEnabled(enabled);
        if (!enabled) {
            tokenService.revokeAll(id);
        }
        return user;
    }

    private User lock(UUID id) {
        return users.findForUpdate(id).orElseThrow(() -> ApiException.notFound("User not found"));
    }

    /** Accepts "linkedin.com/in/me" as well as full links, and nothing but web links. */
    static String webLink(String value, String field) {
        String link = blankToNull(value);
        if (link == null || link.toLowerCase(Locale.ROOT).matches("https?://[^\\s]+")) {
            return link;
        }
        if (link.matches("[\\w-]+(\\.[\\w-]+)+(/[^\\s]*)?")) {
            return "https://" + link;
        }
        throw ApiException.badRequest(field + " must be a web address");
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
