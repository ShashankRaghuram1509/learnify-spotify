package com.learnify.communication.contact;

import com.learnify.common.web.ApiException;
import com.learnify.common.web.PageResponse;
import com.learnify.communication.config.CommunicationProperties;
import com.learnify.communication.domain.ContactMessage;
import com.learnify.communication.domain.ContactMessageRepository;
import com.learnify.communication.notify.Notifier;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** The public contact form and its inbox in the admin console. */
@RestController
@RequiredArgsConstructor
@Transactional
public class ContactController {

    private final ContactMessageRepository messages;
    private final Notifier notifier;
    private final CommunicationProperties properties;

    @PostMapping("/api/contact")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void send(@Valid @RequestBody ContactRequest request) {
        ContactMessage message = messages.save(new ContactMessage(request.name().trim(), request.email().trim(),
                request.subject().trim(), request.message().trim()));
        if (StringUtils.hasText(properties.getSupportEmail())) {
            notifier.requiredEmail(properties.getSupportEmail().trim(), null, "Contact form: " + oneLine(message.getSubject()),
                    "From " + oneLine(message.getName()) + " (" + message.getEmail() + ")\n\n" + message.getMessage(), null, null);
        }
    }

    @GetMapping("/api/admin/contact")
    @PreAuthorize("hasRole('admin')")
    @Transactional(readOnly = true)
    public PageResponse<ContactView> list(@RequestParam(defaultValue = "false") boolean openOnly,
                                          @RequestParam(defaultValue = "0") int page,
                                          @RequestParam(defaultValue = "20") int size) {
        PageRequest pageable = PageRequest.of(Math.max(page, 0), Math.max(1, Math.min(size, 100)), Sort.by(Sort.Direction.DESC, "createdAt"));
        return PageResponse.of(openOnly ? messages.findByHandledAtIsNull(pageable) : messages.findAll(pageable), ContactView::from);
    }

    @PutMapping("/api/admin/contact/{id}/handled")
    @PreAuthorize("hasRole('admin')")
    public ContactView handled(@PathVariable UUID id, @RequestBody HandledRequest request) {
        ContactMessage message = messages.findById(id).orElseThrow(() -> ApiException.notFound("Message not found"));
        message.setHandledAt(request.handled() ? Instant.now() : null);
        return ContactView.from(message);
    }

    private static String oneLine(String text) {
        return text.replaceAll("[\\r\\n]+", " ");
    }

    public record ContactRequest(
            @NotBlank @Size(max = 200) String name,
            @NotBlank @Email @Size(max = 320) String email,
            @NotBlank @Size(max = 200) String subject,
            @NotBlank @Size(max = 5000) String message) {
    }

    public record ContactView(UUID id, String name, String email, String subject, String message, boolean handled,
                              Instant createdAt) {
        static ContactView from(ContactMessage m) {
            return new ContactView(m.getId(), m.getName(), m.getEmail(), m.getSubject(), m.getMessage(),
                    m.getHandledAt() != null, m.getCreatedAt());
        }
    }

    public record HandledRequest(boolean handled) {
    }
}
