package com.learnify.user.auth;

import com.learnify.user.user.UserDtos.UserResponse;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public final class AuthDtos {

    private AuthDtos() {
    }

    public record RegisterRequest(
            @NotBlank @Email @Size(max = 320) String email,
            @NotBlank @ValidPassword String password,
            @NotBlank @Size(max = 200) String fullName) {
    }

    public record LoginRequest(@NotBlank @Email String email, @NotBlank String password) {
    }

    public record ForgotPasswordRequest(@NotBlank @Email String email) {
    }

    public record ResetPasswordRequest(
            @NotBlank @Email String email,
            @NotBlank @Pattern(regexp = "\\s*\\d{6}\\s*", message = "Enter the 6 digits from the email") String code,
            @NotBlank @ValidPassword String newPassword) {
    }

    public record RefreshRequest(@NotBlank String refreshToken) {
    }

    public record AuthResponse(String accessToken, String refreshToken, String tokenType, long expiresIn, UserResponse user) {
    }

    /** A freshly issued access/refresh token pair. */
    public record IssuedTokens(String accessToken, String refreshToken, long expiresIn) {
    }
}
