package com.learnify.assessment.domain;

import com.learnify.common.persistence.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Entity
@Table(name = "proctoring_events")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class ProctoringEvent extends BaseEntity {

    @Column(name = "submission_id", nullable = false)
    private UUID submissionId;

    @Column(name = "event_type", nullable = false, length = 30)
    private String eventType;

    private String details;

    @Column(name = "occurred_at", nullable = false)
    private Instant occurredAt;

    public ProctoringEvent(UUID submissionId, String eventType, String details, Instant occurredAt) {
        this.submissionId = submissionId;
        this.eventType = eventType;
        this.details = details;
        this.occurredAt = occurredAt;
    }
}
