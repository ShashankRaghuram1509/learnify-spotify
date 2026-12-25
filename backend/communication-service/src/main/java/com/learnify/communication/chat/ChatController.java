package com.learnify.communication.chat;

import com.learnify.common.security.AuthUser;
import com.learnify.communication.chat.ChatDtos.ContactView;
import com.learnify.communication.chat.ChatDtos.ConversationView;
import com.learnify.communication.chat.ChatDtos.MessagePage;
import com.learnify.communication.chat.ChatDtos.MessageView;
import com.learnify.communication.chat.ChatDtos.OpenConversationRequest;
import com.learnify.communication.chat.ChatDtos.SendMessageRequest;
import jakarta.validation.Valid;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/chat")
@RequiredArgsConstructor
public class ChatController {

    private final ChatService chat;

    @GetMapping("/contacts")
    public List<ContactView> contacts(AuthUser user) {
        return chat.contacts(user);
    }

    @GetMapping("/conversations")
    public List<ConversationView> conversations(AuthUser user) {
        return chat.list(user);
    }

    /** Opens the conversation with someone, creating it the first time. */
    @PostMapping("/conversations")
    public ConversationView open(AuthUser user, @Valid @RequestBody OpenConversationRequest request) {
        return chat.open(user, request.userId());
    }

    @GetMapping("/conversations/{id}")
    public ConversationView conversation(AuthUser user, @PathVariable UUID id) {
        return chat.get(user, id);
    }

    @GetMapping("/conversations/{id}/messages")
    public MessagePage messages(AuthUser user, @PathVariable UUID id, @RequestParam(required = false) Instant before) {
        return chat.messages(user, id, before);
    }

    @PostMapping("/conversations/{id}/messages")
    @ResponseStatus(HttpStatus.CREATED)
    public MessageView send(AuthUser user, @PathVariable UUID id, @Valid @RequestBody SendMessageRequest request) {
        return chat.send(user, id, request);
    }

    @PostMapping("/conversations/{id}/read")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void read(AuthUser user, @PathVariable UUID id) {
        chat.markRead(user, id);
    }
}
