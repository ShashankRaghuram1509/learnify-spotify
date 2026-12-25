package com.learnify.assessment.web;

import com.learnify.assessment.service.AssessmentFiles;
import com.learnify.assessment.service.SubmissionService;
import com.learnify.assessment.web.AssessmentDtos.DownloadLink;
import com.learnify.assessment.web.AssessmentDtos.GradeRequest;
import com.learnify.assessment.web.AssessmentDtos.ProctoringEventRequest;
import com.learnify.assessment.web.AssessmentDtos.ProctoringResult;
import com.learnify.assessment.web.AssessmentDtos.SubmissionDetail;
import com.learnify.assessment.web.AssessmentDtos.SubmissionView;
import com.learnify.assessment.web.AssessmentDtos.SubmitRequest;
import com.learnify.common.security.AuthUser;
import jakarta.validation.Valid;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/submissions/{id}")
@RequiredArgsConstructor
public class SubmissionController {

    private final SubmissionService submissionService;
    private final AssessmentFiles files;

    @GetMapping
    public SubmissionDetail detail(AuthUser user, @PathVariable UUID id) {
        return submissionService.detail(user, id);
    }

    /** Hand in a test attempt. */
    @PostMapping("/submit")
    public SubmissionView submit(AuthUser user, @PathVariable UUID id, @Valid @RequestBody SubmitRequest request) {
        return submissionService.submitAttempt(user, id, request);
    }

    /** Autosave while a test is open. */
    @PutMapping("/draft")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void saveDraft(AuthUser user, @PathVariable UUID id, @Valid @RequestBody SubmitRequest request) {
        submissionService.saveDraft(user, id, request);
    }

    /** Reported by the app while a proctored test is open (tab switch, app in background, copy, paste...). */
    @PostMapping("/proctoring-events")
    public ProctoringResult proctoringEvent(AuthUser user, @PathVariable UUID id,
                                            @Valid @RequestBody ProctoringEventRequest request) {
        return submissionService.recordProctoringEvent(user, id, request);
    }

    @PutMapping("/grade")
    @PreAuthorize("hasAnyRole('teacher','admin')")
    public SubmissionView grade(AuthUser user, @PathVariable UUID id, @Valid @RequestBody GradeRequest request) {
        return submissionService.grade(user, id, request);
    }

    @GetMapping("/file")
    public DownloadLink file(AuthUser user, @PathVariable UUID id) {
        return files.answerFile(user, id);
    }
}
