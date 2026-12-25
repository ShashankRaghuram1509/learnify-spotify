package com.learnify.communication.live;

import com.learnify.common.security.AuthUser;
import com.learnify.communication.live.LiveDtos.CallRequest;
import com.learnify.communication.live.LiveDtos.CancelRequest;
import com.learnify.communication.live.LiveDtos.ConfirmRequest;
import com.learnify.communication.live.LiveDtos.ScheduleRequest;
import com.learnify.communication.live.LiveDtos.SessionView;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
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
@RequestMapping("/api/live-sessions")
@RequiredArgsConstructor
public class LiveSessionController {

    private final LiveSessionService service;

    @GetMapping
    public List<SessionView> list(AuthUser user, @RequestParam(defaultValue = "false") boolean past) {
        return service.list(user, past);
    }

    @GetMapping("/{id}")
    public SessionView get(AuthUser user, @PathVariable UUID id) {
        return service.get(user, id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('teacher')")
    public SessionView schedule(AuthUser user, @Valid @RequestBody ScheduleRequest request) {
        return service.schedule(user, request);
    }

    @PostMapping("/requests")
    @ResponseStatus(HttpStatus.CREATED)
    public SessionView request(AuthUser user, @Valid @RequestBody CallRequest request) {
        return service.request(user, request);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('teacher')")
    public SessionView confirm(AuthUser user, @PathVariable UUID id, @Valid @RequestBody ConfirmRequest request) {
        return service.confirm(user, id, request);
    }

    @PostMapping("/{id}/cancel")
    public SessionView cancel(AuthUser user, @PathVariable UUID id, @Valid @RequestBody CancelRequest request) {
        return service.cancel(user, id, request.reason());
    }
}
