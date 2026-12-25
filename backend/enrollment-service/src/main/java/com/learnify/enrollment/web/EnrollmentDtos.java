package com.learnify.enrollment.web;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

public final class EnrollmentDtos {

    private EnrollmentDtos() {
    }

    public record EnrollRequest(@NotNull UUID courseId) {
    }

    /** A superset of common's EnrollmentSummary, which other services read. */
    public record EnrollmentView(
            UUID id,
            UUID studentId,
            UUID courseId,
            String courseTitle,
            String teacherName,
            int progress,
            int testProgressBonus,
            int combinedProgress,
            String source,
            Instant enrolledAt,
            Instant completedAt,
            UUID certificateId,
            String certificateNumber) {
    }

    public record EnrollmentDetail(EnrollmentView enrollment, Set<UUID> completedLessonIds, int videoMinutesWatched) {
    }

    public record WatchRequest(@NotNull UUID lessonId, @Min(1) @Max(30) int minutes) {
    }

    public record StudentProgress(
            UUID enrollmentId,
            UUID studentId,
            String studentName,
            int progress,
            int testProgressBonus,
            int combinedProgress,
            int videoMinutesWatched,
            String source,
            Instant enrolledAt,
            Instant completedAt) {
    }

    public record CourseEnrollmentStats(UUID courseId, long students, long completed, double averageProgress) {
    }

    public record PlatformEnrollmentStats(long enrollments, long students, long completions, double averageProgress,
                                          long minutesWatched, List<DayEnrollments> perDay, List<TopCourse> topCourses) {
    }

    public record DayEnrollments(String day, long enrollments, long completions) {
    }

    public record TopCourse(UUID courseId, String courseTitle, long students, long completed, double averageProgress) {
    }

    public record CertificateView(
            UUID id,
            String certificateNumber,
            UUID studentId,
            String studentName,
            UUID courseId,
            String courseTitle,
            String teacherName,
            Instant issuedAt) {
    }

    public record CertificateVerification(
            boolean valid,
            String certificateNumber,
            String studentName,
            String courseTitle,
            Instant issuedAt) {
    }
}
