package com.learnify.user.user;

import com.learnify.common.security.AuthUser;
import com.learnify.common.web.PageResponse;
import com.learnify.user.auth.AuthService;
import com.learnify.user.user.UserDtos.CreateInstructorRequest;
import com.learnify.user.user.UserDtos.UpdateRolesRequest;
import com.learnify.user.user.UserDtos.UpdateStatusRequest;
import com.learnify.user.user.UserDtos.UserResponse;
import com.learnify.user.user.UserDtos.UserStats;
import jakarta.validation.Valid;
import java.time.Instant;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin/users")
@PreAuthorize("hasRole('admin') and @activeAdmins.contains(authentication.name)")
@RequiredArgsConstructor
public class AdminUserController {

    private final UserService userService;
    private final AuthService authService;
    private final UserStatsService statsService;

    @GetMapping
    public PageResponse<UserResponse> list(@RequestParam(defaultValue = "") String q,
                                           @RequestParam(required = false) String role,
                                           @RequestParam(defaultValue = "0") int page,
                                           @RequestParam(defaultValue = "20") int size) {
        PageRequest pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100), Sort.by(Sort.Direction.DESC, "createdAt"));
        Instant now = Instant.now();
        return PageResponse.of(userService.search(q, role, pageable), user -> UserResponse.from(user, now));
    }

    @GetMapping("/stats")
    public UserStats stats(@RequestParam(defaultValue = "30") int days) {
        return statsService.stats(Math.max(1, Math.min(days, 365)));
    }

    /** Creates a teacher account (replaces the old admin-create-instructor function). */
    @PostMapping("/instructors")
    @ResponseStatus(HttpStatus.CREATED)
    public UserResponse createInstructor(@Valid @RequestBody CreateInstructorRequest request) {
        return UserResponse.from(authService.createUser(request.email(), request.password(), request.fullName(), AuthUser.TEACHER), Instant.now());
    }

    @PutMapping("/{id}/roles")
    public UserResponse updateRoles(@PathVariable UUID id, @Valid @RequestBody UpdateRolesRequest request, AuthUser actor) {
        return UserResponse.from(userService.updateRoles(id, request.roles(), actor), Instant.now());
    }

    @PutMapping("/{id}/status")
    public UserResponse updateStatus(@PathVariable UUID id, @RequestBody UpdateStatusRequest request, AuthUser actor) {
        return UserResponse.from(userService.updateStatus(id, request.enabled(), actor), Instant.now());
    }
}
