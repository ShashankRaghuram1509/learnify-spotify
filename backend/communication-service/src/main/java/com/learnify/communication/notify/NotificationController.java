package com.learnify.communication.notify;

import com.learnify.common.security.AuthUser;
import com.learnify.common.web.PageResponse;
import com.learnify.communication.domain.ConversationRepository;
import com.learnify.communication.domain.Notification;
import com.learnify.communication.domain.NotificationRepository;
import com.learnify.communication.domain.Recipients;
import com.learnify.communication.realtime.RealtimeBroadcaster;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.Set;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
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
@RequestMapping("/api/notifications")
@RequiredArgsConstructor
@Transactional
public class NotificationController {

    private final NotificationRepository notifications;
    private final ConversationRepository conversations;
    private final Recipients recipients;
    private final RealtimeBroadcaster realtime;

    @GetMapping
    @Transactional(readOnly = true)
    public PageResponse<NotificationView> list(AuthUser user, @RequestParam(defaultValue = "0") int page,
                                               @RequestParam(defaultValue = "20") int size) {
        return PageResponse.of(notifications.findByUserId(user.id(), PageRequest.of(Math.max(page, 0),
                Math.max(1, Math.min(size, 100)), Sort.by(Sort.Direction.DESC, "createdAt"))), NotificationView::from);
    }

    /** Badge counts. Also keeps the address book current, because every signed-in app asks for this. */
    @GetMapping("/unread")
    public UnreadCounts unread(AuthUser user) {
        recipients.remember(user.id(), user.email(), user.name());
        long messages = conversations.unreadCounts(user.id()).stream().mapToLong(ConversationRepository.UnreadCount::getUnread).sum();
        return new UnreadCounts(notifications.countByUserIdAndReadAtIsNull(user.id()), messages);
    }

    @PostMapping("/{id}/read")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void read(AuthUser user, @PathVariable UUID id) {
        if (notifications.markRead(user.id(), id, Instant.now()) > 0) {
            realtime.signal(Set.of(user.id()), "notification", null);
        }
    }

    @PostMapping("/read-all")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void readAll(AuthUser user) {
        if (notifications.markAllRead(user.id(), Instant.now()) > 0) {
            realtime.signal(Set.of(user.id()), "notification", null);
        }
    }

    @GetMapping("/preferences")
    public Preferences preferences(AuthUser user) {
        recipients.remember(user.id(), user.email(), user.name());
        return recipients.find(user.id()).map(r -> new Preferences(r.emailEnabled(), r.pushEnabled()))
                .orElse(new Preferences(true, true));
    }

    @PutMapping("/preferences")
    public Preferences updatePreferences(AuthUser user, @Valid @RequestBody Preferences request) {
        recipients.remember(user.id(), user.email(), user.name());
        recipients.updatePreferences(user.id(), request.email(), request.push());
        return request;
    }

    @PostMapping("/devices")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void registerDevice(AuthUser user, @Valid @RequestBody DeviceRequest request) {
        recipients.registerDevice(user.id(), request.token(), request.platform());
    }

    @PostMapping("/devices/remove")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeDevice(AuthUser user, @Valid @RequestBody DeviceRequest request) {
        recipients.removeDevice(user.id(), request.token());
    }

    public record NotificationView(UUID id, String type, String title, String body, String link, boolean read,
                                   Instant createdAt) {
        static NotificationView from(Notification n) {
            return new NotificationView(n.getId(), n.getType(), n.getTitle(), n.getBody(), n.getLink(),
                    n.getReadAt() != null, n.getCreatedAt());
        }
    }

    public record UnreadCounts(long notifications, long messages) {
    }

    public record Preferences(boolean email, boolean push) {
    }

    public record DeviceRequest(
            @NotBlank @Size(max = 200) @Pattern(regexp = "Expo(nent)?PushToken\\[[^\\]]+\\]", message = "must be an Expo push token") String token,
            @NotBlank @Pattern(regexp = "ios|android") String platform) {
    }
}
