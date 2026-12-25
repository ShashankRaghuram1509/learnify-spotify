package com.learnify.ai.web;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class AiDtos {

    private AiDtos() {
    }

    /**
     * @param available the assistant is set up on this server
     * @param real      false when answers are test answers
     * @param included  the caller's plan (or role) includes the assistant
     */
    public record AssistantStatus(boolean available, boolean real, boolean included, int dailyLimit, int usedToday) {
    }

    /** Leave conversationId out to start a new conversation; courseId and lessonId then make it about a lesson. */
    public record ChatRequest(UUID conversationId, @NotBlank @Size(max = 4000) String message, UUID courseId, UUID lessonId) {
    }

    public record ChatMessage(long id, String role, String content, Instant createdAt) {
    }

    public record ConversationView(UUID id, String title, UUID courseId, UUID lessonId, String lessonTitle, Instant updatedAt) {
    }

    public record ConversationDetail(ConversationView conversation, List<ChatMessage> messages) {
    }

    public record ChatReply(ConversationView conversation, ChatMessage question, ChatMessage answer) {
    }
}
