package com.learnify.common.security;

import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;

/**
 * The authenticated caller, read from the access token that user-service issued.
 * Controllers receive it by declaring an {@code AuthUser} parameter (required) or an
 * {@code Optional<AuthUser>} parameter (for endpoints that also serve anonymous callers).
 */
public record AuthUser(UUID id, String email, String name, Set<String> roles) {

    public static final String STUDENT = "student";
    public static final String TEACHER = "teacher";
    public static final String ADMIN = "admin";

    public boolean hasRole(String role) {
        return roles.contains(role);
    }

    public boolean isAdmin() {
        return hasRole(ADMIN);
    }

    public boolean isTeacher() {
        return hasRole(TEACHER);
    }

    public boolean isStudent() {
        return hasRole(STUDENT);
    }

    public String displayName() {
        return name == null || name.isBlank() ? email : name;
    }

    public static AuthUser fromJwt(Jwt jwt) {
        List<String> roles = jwt.getClaimAsStringList("roles");
        return new AuthUser(
                UUID.fromString(jwt.getSubject()),
                jwt.getClaimAsString("email"),
                jwt.getClaimAsString("name"),
                roles == null ? Set.of() : Set.copyOf(roles));
    }

    public static Optional<AuthUser> current() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication instanceof JwtAuthenticationToken token) {
            return Optional.of(fromJwt(token.getToken()));
        }
        return Optional.empty();
    }
}
