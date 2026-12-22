package com.learnify.assessment.service;

import com.learnify.assessment.domain.SubmissionRepository;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Submits test attempts whose time limit passed while the app was closed. */
@Slf4j
@Component
@RequiredArgsConstructor
public class ExpiredAttemptsJob {

    private final SubmissionRepository submissions;
    private final SubmissionService submissionService;

    @Scheduled(fixedDelayString = "${learnify.assessment.expired-attempts-interval:60000}", initialDelay = 30000)
    public void closeExpiredAttempts() {
        List<UUID> expired = submissions.findExpiredAttempts(Instant.now().minus(SubmissionService.GRACE), PageRequest.of(0, 50));
        for (UUID id : expired) {
            try {
                submissionService.finalizeExpired(id);
            } catch (RuntimeException e) {
                log.warn("Could not close expired attempt {}: {}", id, e.getMessage());
            }
        }
        if (!expired.isEmpty()) {
            log.info("Closed {} expired test attempt(s)", expired.size());
        }
    }
}
