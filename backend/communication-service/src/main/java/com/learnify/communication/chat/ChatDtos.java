package com.learnify.communication.chat;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class ChatDtos {

    private ChatDtos() {
    }

    /** Someone the caller may write to. */
    public record ContactView(UUID userId, String name, List<String> courses, UUID conversationId) {
    }

    /**
     * @param canSend false when a student's plan has no instructor chat and the teacher has not written first
     */
    public record ConversationView(UUID id, UUID otherUserId, String otherName, String lastMessage, boolean lastMessageMine,
                                   Instant lastMessageAt, long unread, boolean canSend) {
    }

    public record MessageView(UUID id, UUID conversationId, UUID senderId, boolean mine, String body, Instant createdAt,
                              UUID clientId) {
    }

    /** Newest first. {@code hasMore} means older messages exist before the last one. */
    public record MessagePage(List<MessageView> messages, boolean hasMore) {
    }

    public record OpenConversationRequest(@NotNull UUID userId) {
    }

    public record SendMessageRequest(@NotBlank @Size(max = 4000) String body, UUID clientId) {
    }
}
