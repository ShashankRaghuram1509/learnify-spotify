package com.learnify.common.client;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.learnify.common.web.ApiException;
import java.util.List;
import java.util.UUID;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.web.client.RestClient;

/**
 * Calls enrollment-service on behalf of the current user (their token is relayed).
 */
public class EnrollmentClient {

    private final RestClient restClient;

    public EnrollmentClient(RestClient restClient) {
        this.restClient = restClient;
    }

    /** Whether the caller is enrolled, and whether their access is still paid for. */
    public CourseAccessStatus access(UUID courseId) {
        CourseAccessStatus status = restClient.get()
                .uri("/api/enrollments/me/courses/{courseId}/access", courseId)
                .retrieve()
                .body(CourseAccessStatus.class);
        return status == null ? new CourseAccessStatus(false, false) : status;
    }

    public boolean isEnrolled(UUID courseId) {
        return access(courseId).enrolled();
    }

    /** Fails with 403 when the caller is not enrolled, and 402 when the plan they enrolled with has ended. */
    public void requireAccess(UUID courseId, String notEnrolledMessage) {
        CourseAccessStatus status = access(courseId);
        if (!status.enrolled()) {
            throw ApiException.forbidden(notEnrolledMessage);
        }
        if (!status.active()) {
            throw ApiException.paymentRequired("Your plan has ended. Renew it or buy this course to continue. Your progress is saved.");
        }
    }

    public List<EnrollmentSummary> myEnrollments() {
        List<EnrollmentSummary> enrollments = restClient.get()
                .uri("/api/enrollments/me")
                .retrieve()
                .body(new ParameterizedTypeReference<List<EnrollmentSummary>>() { });
        return enrollments == null ? List.of() : enrollments;
    }

    /** Students enrolled in the calling teacher's courses. */
    public List<TeachingStudent> teachingStudents() {
        List<TeachingStudent> students = restClient.get()
                .uri("/api/enrollments/teaching/students")
                .retrieve()
                .body(new ParameterizedTypeReference<List<TeachingStudent>>() { });
        return students == null ? List.of() : students;
    }

    public List<CertificateSummary> myCertificates() {
        return certificates("/api/certificates/me");
    }

    /** Any student's certificates; only admins may ask. */
    public List<CertificateSummary> certificatesOf(UUID studentId) {
        return certificates("/api/certificates/students/" + studentId);
    }

    private List<CertificateSummary> certificates(String path) {
        List<CertificateSummary> certificates = restClient.get().uri(path).retrieve()
                .body(new ParameterizedTypeReference<List<CertificateSummary>>() { });
        return certificates == null ? List.of() : certificates;
    }

    /**
     * @param active false when the student enrolled with a plan that is no longer active
     */
    @JsonIgnoreProperties(ignoreUnknown = true)
    public record CourseAccessStatus(boolean enrolled, boolean active) {
    }
}
