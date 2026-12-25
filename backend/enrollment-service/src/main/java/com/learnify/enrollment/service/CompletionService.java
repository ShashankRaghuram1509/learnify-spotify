package com.learnify.enrollment.service;

import com.learnify.common.events.CourseCompletedEvent;
import com.learnify.common.events.Events;
import com.learnify.common.messaging.OutboxService;
import com.learnify.enrollment.domain.Certificate;
import com.learnify.enrollment.domain.CertificateRepository;
import com.learnify.enrollment.domain.Enrollment;
import com.learnify.enrollment.domain.LessonProgressRepository;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Progress and completion rules, carried over from the original database triggers:
 * combined progress = min(100, lesson progress + test bonus); a certificate is issued when it reaches 100.
 */
@Service
@RequiredArgsConstructor
@Transactional(propagation = Propagation.MANDATORY)
public class CompletionService {

    public static final int TEST_BONUS = 10;
    public static final double TEST_BONUS_THRESHOLD_PERCENT = 75.0;

    private static final char[] ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789".toCharArray();

    private final LessonProgressRepository lessonProgress;
    private final CertificateRepository certificates;
    private final OutboxService outbox;
    private final SecureRandom random = new SecureRandom();

    /** Lesson progress is the share of the course's current lessons that the student completed, rounded down. */
    public void recomputeProgress(Enrollment enrollment, List<UUID> courseLessonIds) {
        if (courseLessonIds.isEmpty()) {
            enrollment.setProgress(0);
            return;
        }
        Set<UUID> completed = lessonProgress.findLessonIds(enrollment.getId());
        long done = courseLessonIds.stream().filter(completed::contains).count();
        enrollment.setProgress((int) (done * 100 / courseLessonIds.size()));
    }

    /** Issues the certificate once combined progress reaches 100. Completion is permanent. */
    public void checkCompletion(Enrollment enrollment) {
        if (enrollment.getCompletedAt() != null || enrollment.combinedProgress() < 100) {
            return;
        }
        Instant now = Instant.now();
        enrollment.setCompletedAt(now);
        Certificate certificate = certificates.save(new Certificate(enrollment, newCertificateNumber(now), now));
        outbox.enqueue(Events.COURSE_COMPLETED, new CourseCompletedEvent(UUID.randomUUID(), enrollment.getId(),
                enrollment.getStudentId(), certificate.getStudentName(), enrollment.getCourseId(),
                enrollment.getCourseTitle(), certificate.getId(), certificate.getCertificateNumber(), now));
    }

    /** Certificate numbers look like LRN-2026-7KQ2M9XA. The year matches the date printed on the certificate. */
    String newCertificateNumber(Instant issuedAt) {
        String year = String.valueOf(issuedAt.atZone(CertificatePdfRenderer.ZONE).getYear());
        String number;
        do {
            StringBuilder suffix = new StringBuilder(8);
            for (int i = 0; i < 8; i++) {
                suffix.append(ALPHABET[random.nextInt(ALPHABET.length)]);
            }
            number = "LRN-" + year + "-" + suffix;
        } while (certificates.existsByCertificateNumber(number));
        return number;
    }
}
