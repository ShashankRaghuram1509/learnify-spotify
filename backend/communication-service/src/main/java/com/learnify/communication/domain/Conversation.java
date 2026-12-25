package com.learnify.communication.domain;

import com.learnify.common.persistence.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** The one conversation between a student and a teacher. */
@Getter
@Setter
@Entity
@Table(name = "conversations")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Conversation extends BaseEntity {

    @Column(name = "student_id", nullable = false)
    private UUID studentId;

    @Column(name = "student_name", length = 200)
    private String studentName;

    @Column(name = "teacher_id", nullable = false)
    private UUID teacherId;

    @Column(name = "teacher_name", length = 200)
    private String teacherName;

    @Column(name = "last_message_at")
    private Instant lastMessageAt;

    @Column(name = "last_message_preview", length = 200)
    private String lastMessagePreview;

    @Column(name = "last_sender_id")
    private UUID lastSenderId;

    /** Once the teacher has written, the student may answer on any plan. */
    @Column(name = "teacher_wrote", nullable = false)
    private boolean teacherWrote;

    @Column(name = "student_read_at")
    private Instant studentReadAt;

    @Column(name = "teacher_read_at")
    private Instant teacherReadAt;

    public boolean hasParticipant(UUID userId) {
        return studentId.equals(userId) || teacherId.equals(userId);
    }

    public UUID otherParticipant(UUID userId) {
        return studentId.equals(userId) ? teacherId : studentId;
    }

    public String otherName(UUID userId) {
        return studentId.equals(userId) ? teacherName : studentName;
    }

    public Instant readAt(UUID userId) {
        return studentId.equals(userId) ? studentReadAt : teacherReadAt;
    }

    public void markRead(UUID userId, Instant now) {
        if (studentId.equals(userId)) {
            studentReadAt = now;
        } else {
            teacherReadAt = now;
        }
    }
}
