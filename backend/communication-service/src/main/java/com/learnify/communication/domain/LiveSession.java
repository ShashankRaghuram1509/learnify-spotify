package com.learnify.communication.domain;

import com.learnify.common.persistence.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** A one-to-one video call. Students on a premium plan request one; the teacher confirms the time. */
@Getter
@Setter
@Entity
@Table(name = "live_sessions")
@NoArgsConstructor
public class LiveSession extends BaseEntity {

    public static final String REQUESTED = "requested";
    public static final String SCHEDULED = "scheduled";
    public static final String COMPLETED = "completed";
    public static final String CANCELLED = "cancelled";

    @Column(name = "teacher_id", nullable = false)
    private UUID teacherId;

    @Column(name = "teacher_name", length = 200)
    private String teacherName;

    @Column(name = "student_id", nullable = false)
    private UUID studentId;

    @Column(name = "student_name", length = 200)
    private String studentName;

    @Column(name = "course_id")
    private UUID courseId;

    @Column(name = "course_title", length = 200)
    private String courseTitle;

    @Column(nullable = false, length = 200)
    private String topic;

    @Column(name = "starts_at", nullable = false)
    private Instant startsAt;

    @Column(name = "duration_minutes", nullable = false)
    private int durationMinutes;

    /** Set once the session is scheduled. */
    @Column(name = "meeting_url", length = 1000)
    private String meetingUrl;

    @Column(nullable = false, length = 20)
    private String status = SCHEDULED;

    @Column(name = "cancel_reason", length = 500)
    private String cancelReason;

    @Column(name = "reminded_at")
    private Instant remindedAt;

    public Instant endsAt() {
        return startsAt.plusSeconds(durationMinutes * 60L);
    }

    public boolean isOpen() {
        return REQUESTED.equals(status) || SCHEDULED.equals(status);
    }
}
