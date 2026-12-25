package com.learnify.communication.domain;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ChatMessageRepository extends JpaRepository<ChatMessage, UUID> {

    Optional<ChatMessage> findByConversationIdAndClientId(UUID conversationId, UUID clientId);

    @Query("SELECT m FROM ChatMessage m WHERE m.conversationId = :conversationId ORDER BY m.createdAt DESC, m.id DESC")
    List<ChatMessage> latest(@Param("conversationId") UUID conversationId, Limit limit);

    @Query("""
            SELECT m FROM ChatMessage m WHERE m.conversationId = :conversationId AND m.createdAt < :before
            ORDER BY m.createdAt DESC, m.id DESC""")
    List<ChatMessage> before(@Param("conversationId") UUID conversationId, @Param("before") Instant before, Limit limit);
}
