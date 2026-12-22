package com.learnify.common.client;

import java.util.List;
import java.util.UUID;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;

/**
 * Calls enrollment-service on behalf of the current user (their token is relayed).
 */
public class EnrollmentClient {

    private final RestClient restClient;

    public EnrollmentClient(RestClient restClient) {
        this.restClient = restClient;
    }

    public boolean isEnrolled(UUID courseId) {
        try {
            restClient.get().uri("/api/enrollments/me/courses/{courseId}", courseId).retrieve().toBodilessEntity();
            return true;
        } catch (HttpClientErrorException.NotFound e) {
            return false;
        }
    }

    public List<EnrollmentSummary> myEnrollments() {
        List<EnrollmentSummary> enrollments = restClient.get()
                .uri("/api/enrollments/me")
                .retrieve()
                .body(new ParameterizedTypeReference<List<EnrollmentSummary>>() { });
        return enrollments == null ? List.of() : enrollments;
    }
}
