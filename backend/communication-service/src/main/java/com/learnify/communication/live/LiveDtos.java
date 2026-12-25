package com.learnify.communication.live;

import jakarta.validation.constraints.Future;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.UUID;

public final class LiveDtos {

    private LiveDtos() {
    }

    public record SessionView(UUID id, UUID teacherId, String teacherName, UUID studentId, String studentName, UUID courseId,
                              String courseTitle, String topic, Instant startsAt, Instant endsAt, int durationMinutes,
                              String meetingUrl, String status, String cancelReason) {
    }

    /** A teacher schedules a call. Without a meetingUrl a private room is created. */
    public record ScheduleRequest(
            @NotNull UUID studentId,
            UUID courseId,
            @NotBlank @Size(max = 200) String topic,
            @NotNull @Future(message = "must be in the future") Instant startsAt,
            @Min(10) @Max(240) int durationMinutes,
            @Size(max = 1000) String meetingUrl) {
    }

    /** A student asks for a call at a time that suits them; the teacher confirms or moves it. */
    public record CallRequest(
            @NotNull UUID teacherId,
            @NotBlank @Size(max = 200) String topic,
            @NotNull @Future(message = "must be in the future") Instant startsAt) {
    }

    /** Confirms a request or moves a scheduled call. */
    public record ConfirmRequest(
            @NotNull @Future(message = "must be in the future") Instant startsAt,
            @Min(10) @Max(240) int durationMinutes,
            @Size(max = 1000) String meetingUrl) {
    }

    public record CancelRequest(@Size(max = 500) String reason) {
    }
}
