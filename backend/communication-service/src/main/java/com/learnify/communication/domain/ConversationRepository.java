package com.learnify.communication.domain;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ConversationRepository extends JpaRepository<Conversation, UUID> {

    Optional<Conversation> findByStudentIdAndTeacherId(UUID studentId, UUID teacherId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT c FROM Conversation c WHERE c.id = :id")
    Optional<Conversation> findForUpdate(@Param("id") UUID id);

    @Query("""
            SELECT c FROM Conversation c WHERE (c.studentId = :userId OR c.teacherId = :userId)
            AND c.lastMessageAt IS NOT NULL ORDER BY c.lastMessageAt DESC""")
    List<Conversation> findActive(@Param("userId") UUID userId, Limit limit);

    @Modifying
    @Query(value = """
            INSERT INTO conversations (id, student_id, student_name, teacher_id, teacher_name, created_at, updated_at)
            VALUES (:id, :studentId, :studentName, :teacherId, :teacherName, now(), now())
            ON CONFLICT (student_id, teacher_id) DO NOTHING""", nativeQuery = true)
    int insertIfAbsent(@Param("id") UUID id, @Param("studentId") UUID studentId, @Param("studentName") String studentName,
                       @Param("teacherId") UUID teacherId, @Param("teacherName") String teacherName);

    /** Unread messages per conversation, counting only what the other person wrote. */
    @Query(value = """
            SELECT c.id AS "conversationId", COUNT(m.id) AS "unread"
            FROM conversations c JOIN chat_messages m ON m.conversation_id = c.id AND m.sender_id <> :userId
            WHERE (c.student_id = :userId OR c.teacher_id = :userId)
              AND m.created_at > COALESCE(CASE WHEN c.student_id = :userId THEN c.student_read_at ELSE c.teacher_read_at END,
                                          '-infinity'::timestamptz)
            GROUP BY c.id""", nativeQuery = true)
    List<UnreadCount> unreadCounts(@Param("userId") UUID userId);

    interface UnreadCount {
        UUID getConversationId();

        long getUnread();
    }
}
