package com.learnify.user.user;

import com.learnify.common.security.AuthUser;
import com.learnify.common.storage.PresignedUpload;
import com.learnify.user.user.UserDtos.AvatarUploadRequest;
import com.learnify.user.user.UserDtos.ChangePasswordRequest;
import com.learnify.user.user.UserDtos.DeleteAccountRequest;
import com.learnify.user.user.UserDtos.SubscriptionResponse;
import com.learnify.user.user.UserDtos.UpdateProfileRequest;
import com.learnify.user.user.UserDtos.UserResponse;
import com.learnify.user.user.UserDtos.UserSummary;
import jakarta.validation.Valid;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;
    private final AvatarService avatarService;
    private final AccountDeletionService accountDeletionService;

    @GetMapping("/me")
    public UserResponse me(AuthUser user) {
        return UserResponse.from(userService.get(user.id()), Instant.now());
    }

    @PutMapping("/me")
    public UserResponse updateMe(AuthUser user, @Valid @RequestBody UpdateProfileRequest request) {
        return UserResponse.from(userService.updateProfile(user.id(), request), Instant.now());
    }

    /** Changing the password signs the user out on every other device. */
    @PostMapping("/me/password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void changePassword(AuthUser user, @Valid @RequestBody ChangePasswordRequest request) {
        userService.changePassword(user.id(), request);
    }

    @PostMapping("/me/avatar-upload")
    public PresignedUpload avatarUpload(AuthUser user, @Valid @RequestBody AvatarUploadRequest request) {
        return avatarService.presign(user, request);
    }

    /** Closes the account and removes its personal data. This cannot be undone. */
    @PostMapping("/me/delete")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteAccount(AuthUser user, @Valid @RequestBody DeleteAccountRequest request) {
        accountDeletionService.delete(user.id(), request.password());
    }

    @GetMapping("/me/subscription")
    public SubscriptionResponse mySubscription(AuthUser user) {
        return SubscriptionResponse.from(userService.get(user.id()), Instant.now());
    }

    /** Names of several users, for teacher and admin screens (for example a submissions list). */
    @GetMapping("/summaries")
    @PreAuthorize("hasAnyRole('teacher', 'admin')")
    public List<UserSummary> summaries(AuthUser user, @RequestParam List<UUID> ids) {
        return userService.findAll(ids.stream().distinct().limit(200).toList()).stream()
                .map(u -> UserSummary.from(u, user.isAdmin())).toList();
    }
}
