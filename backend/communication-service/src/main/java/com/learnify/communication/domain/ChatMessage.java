package com.learnify.communication.domain;

import com.learnify.common.persistence.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Entity
@Table(name = "chat_messages")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class ChatMessage extends BaseEntity {

    @Column(name = "conversation_id", nullable = false)
    private UUID conversationId;

    @Column(name = "sender_id", nullable = false)
    private UUID senderId;

    @Column(nullable = false)
    private String body;

    /** Chosen by the app, so a retried send is stored once. */
    @Column(name = "client_id")
    private UUID clientId;

    public ChatMessage(UUID conversationId, UUID senderId, String body, UUID clientId) {
        this.conversationId = conversationId;
        this.senderId = senderId;
        this.body = body;
        this.clientId = clientId;
    }
}
