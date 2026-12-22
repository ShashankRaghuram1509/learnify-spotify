package com.learnify.user.auth;

import com.learnify.user.user.UserDtos.UserResponse;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public final class AuthDtos {

    private AuthDtos() {
    }

    public record RegisterRequest(
            @NotBlank @Email @Size(max = 320) String email,
            @NotBlank @Size(min = 8, max = 100, message = "Password must be 8 to 100 characters") String password,
            @NotBlank @Size(max = 200) String fullName) {
    }

    public record LoginRequest(@NotBlank @Email String email, @NotBlank String password) {
    }

    public record RefreshRequest(@NotBlank String refreshToken) {
    }

    public record AuthResponse(String accessToken, String refreshToken, String tokenType, long expiresIn, UserResponse user) {
    }

    /** A freshly issued access/refresh token pair. */
    public record IssuedTokens(String accessToken, String refreshToken, long expiresIn) {
    }
}
