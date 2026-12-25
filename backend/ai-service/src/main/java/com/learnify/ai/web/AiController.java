package com.learnify.ai.web;

import com.learnify.ai.chat.AssistantService;
import com.learnify.ai.web.AiDtos.AssistantStatus;
import com.learnify.ai.web.AiDtos.ChatReply;
import com.learnify.ai.web.AiDtos.ChatRequest;
import com.learnify.ai.web.AiDtos.ConversationDetail;
import com.learnify.ai.web.AiDtos.ConversationView;
import com.learnify.common.security.AuthUser;
import com.learnify.common.web.PageResponse;
import jakarta.validation.Valid;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/ai")
@RequiredArgsConstructor
public class AiController {

    private final AssistantService assistant;

    @GetMapping("/status")
    public AssistantStatus status(AuthUser user) {
        return assistant.status(user);
    }

    @PostMapping("/chat")
    public ChatReply chat(AuthUser user, @Valid @RequestBody ChatRequest request) {
        return assistant.chat(user, request);
    }

    @GetMapping("/conversations")
    public PageResponse<ConversationView> conversations(AuthUser user, @RequestParam(defaultValue = "0") int page,
                                                        @RequestParam(defaultValue = "20") int size) {
        return assistant.list(user, PageRequest.of(Math.max(page, 0), Math.max(1, Math.min(size, 50)),
                Sort.by(Sort.Direction.DESC, "updatedAt")));
    }

    @GetMapping("/conversations/{id}")
    public ConversationDetail conversation(AuthUser user, @PathVariable UUID id) {
        return assistant.get(user, id);
    }

    @DeleteMapping("/conversations/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(AuthUser user, @PathVariable UUID id) {
        assistant.delete(user, id);
    }
}
