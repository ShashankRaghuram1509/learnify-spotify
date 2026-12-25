package com.learnify.assessment.service;

import com.learnify.assessment.domain.Assignment;
import com.learnify.assessment.domain.ProctoringEvent;
import com.learnify.assessment.domain.Submission;
import com.learnify.assessment.web.AssessmentDtos.AssignmentView;
import com.learnify.assessment.web.AssessmentDtos.ProctoringEventView;
import com.learnify.assessment.web.AssessmentDtos.SubmissionView;

final class Views {

    private Views() {
    }

    static boolean isHttpUrl(String value) {
        if (value == null) {
            return false;
        }
        String lower = value.toLowerCase();
        return lower.startsWith("https://") || lower.startsWith("http://");
    }

    static AssignmentView assignment(Assignment a) {
        return assignment(a, false);
    }

    /** @param locked hides a test's questions from a student who has not started it */
    static AssignmentView assignment(Assignment a, boolean locked) {
        String attachment = a.getAttachmentUrl();
        boolean link = isHttpUrl(attachment);
        return new AssignmentView(a.getId(), a.getCourseId(), a.getCourseTitle(), a.getTeacherId(), a.getTitle(),
                locked ? null : a.getDescription(), a.getType(), a.getDueDate(), a.getTotalMarks(), a.getDurationMinutes(),
                link && !locked ? attachment : null, attachment != null && !link, a.isAllowLateSubmission(), a.isProctoringEnabled(),
                a.getMaxAttempts(), a.isPublished(), a.getCreatedAt(), locked);
    }

    static SubmissionView submission(Submission s, int totalMarks) {
        return new SubmissionView(s.getId(), s.getAssignmentId(), s.getStudentId(), s.getStudentName(), s.getAttemptNumber(),
                s.getStatus(), s.getContent(), s.getFileKey() != null, s.getLinkUrl(), s.getStartedAt(), s.getSubmittedAt(),
                s.getDeadlineAt(), s.isLate(), s.getViolationCount(), s.getMarksObtained(), totalMarks, s.getFeedback(),
                s.getGradedAt());
    }

    /** For lists: leaves out the answer, which can be long. */
    static SubmissionView submissionRow(Submission s, int totalMarks) {
        return new SubmissionView(s.getId(), s.getAssignmentId(), s.getStudentId(), s.getStudentName(), s.getAttemptNumber(),
                s.getStatus(), null, s.getFileKey() != null, s.getLinkUrl(), s.getStartedAt(), s.getSubmittedAt(),
                s.getDeadlineAt(), s.isLate(), s.getViolationCount(), s.getMarksObtained(), totalMarks, null, s.getGradedAt());
    }

    static ProctoringEventView event(ProctoringEvent e) {
        return new ProctoringEventView(e.getEventType(), e.getDetails(), e.getOccurredAt());
    }
}
