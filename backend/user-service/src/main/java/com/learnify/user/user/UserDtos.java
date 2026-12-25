package com.learnify.user.user;

import com.learnify.user.auth.ValidPassword;
import com.learnify.user.domain.User;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

public final class UserDtos {

    private UserDtos() {
    }

    public record UserResponse(
            UUID id,
            String email,
            String fullName,
            List<String> roles,
            String phone,
            String avatarUrl,
            String college,
            String address,
            String experienceLevel,
            List<String> interests,
            String linkedinUrl,
            String resumeUrl,
            String resumeText,
            SubscriptionResponse subscription,
            boolean enabled,
            Instant createdAt) {

        public static UserResponse from(User user, Instant now) {
            return new UserResponse(user.getId(), user.getEmail(), user.getFullName(), user.sortedRoles(), user.getPhone(),
                    user.getAvatarUrl(), user.getCollege(), user.getAddress(), user.getExperienceLevel(),
                    user.getInterests() == null ? List.of() : List.copyOf(user.getInterests()), user.getLinkedinUrl(),
                    user.getResumeUrl(), user.getResumeText(), SubscriptionResponse.from(user, now), user.isEnabled(),
                    user.getCreatedAt());
        }
    }

    public record SubscriptionResponse(String tier, Instant expiresAt, boolean active) {

        public static SubscriptionResponse from(User user, Instant now) {
            return new SubscriptionResponse(user.getSubscriptionTier(), user.getSubscriptionExpiresAt(), user.hasActiveSubscription(now));
        }
    }

    public record UpdateProfileRequest(
            @Size(min = 1, max = 200) String fullName,
            @Size(max = 40) String phone,
            @Size(max = 2048) String avatarUrl,
            @Size(max = 200) String college,
            @Size(max = 500) String address,
            @Size(max = 40) String experienceLevel,
            @Size(max = 20) List<@NotBlank @Size(max = 60) String> interests,
            @Size(max = 2048) String linkedinUrl,
            @Size(max = 2048) String resumeUrl,
            @Size(max = 20000) String resumeText) {
    }

    public record ChangePasswordRequest(
            @NotBlank String currentPassword,
            @NotBlank @ValidPassword String newPassword) {
    }

    /** How a user appears in lists. Only admins get the email address. */
    public record UserSummary(UUID id, String fullName, String email, String avatarUrl) {
        public static UserSummary from(User user, boolean withEmail) {
            return new UserSummary(user.getId(), user.getFullName(), withEmail ? user.getEmail() : null, user.getAvatarUrl());
        }
    }

    public record AvatarUploadRequest(@NotBlank @Size(max = 200) String fileName, @NotBlank @Size(max = 100) String contentType,
                                      @NotNull Long sizeBytes) {
    }

    public record DeleteAccountRequest(@NotBlank String password) {
    }

    public record UserStats(long users, long students, long teachers, long admins, long disabled,
                            Map<String, Long> activePlans, List<DaySignups> signupsPerDay) {
    }

    public record DaySignups(String day, long signups) {
    }

    public record CreateInstructorRequest(
            @NotBlank @Email @Size(max = 320) String email,
            @NotBlank @Size(max = 200) String fullName,
            @NotBlank @ValidPassword String password) {
    }

    public record UpdateRolesRequest(
            @NotEmpty Set<@Pattern(regexp = "student|teacher|admin", message = "Unknown role") String> roles) {
    }

    public record UpdateStatusRequest(boolean enabled) {
    }
}
