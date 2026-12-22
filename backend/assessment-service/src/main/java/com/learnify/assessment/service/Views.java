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
        String attachment = a.getAttachmentUrl();
        boolean link = isHttpUrl(attachment);
        return new AssignmentView(a.getId(), a.getCourseId(), a.getCourseTitle(), a.getTeacherId(), a.getTitle(),
                a.getDescription(), a.getType(), a.getDueDate(), a.getTotalMarks(), a.getDurationMinutes(),
                link ? attachment : null, attachment != null && !link, a.isAllowLateSubmission(), a.isProctoringEnabled(),
                a.getMaxAttempts(), a.isPublished(), a.getCreatedAt());
    }

    static SubmissionView submission(Submission s, int totalMarks) {
        return new SubmissionView(s.getId(), s.getAssignmentId(), s.getStudentId(), s.getStudentName(), s.getAttemptNumber(),
                s.getStatus(), s.getContent(), s.getFileKey() != null, s.getLinkUrl(), s.getStartedAt(), s.getSubmittedAt(),
                s.getDeadlineAt(), s.isLate(), s.getViolationCount(), s.getMarksObtained(), totalMarks, s.getFeedback(),
                s.getGradedAt());
    }

    static ProctoringEventView event(ProctoringEvent e) {
        return new ProctoringEventView(e.getEventType(), e.getDetails(), e.getOccurredAt());
    }
}
