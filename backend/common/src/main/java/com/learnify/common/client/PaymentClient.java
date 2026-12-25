package com.learnify.common.client;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import java.util.UUID;
import org.springframework.web.client.RestClient;

/**
 * Calls payment-service on behalf of the current user (their token is relayed).
 */
public class PaymentClient {

    private final RestClient restClient;

    public PaymentClient(RestClient restClient) {
        this.restClient = restClient;
    }

    public boolean hasPurchasedCourse(UUID courseId) {
        PurchaseStatus status = restClient.get()
                .uri("/api/payments/me/courses/{courseId}", courseId)
                .retrieve()
                .body(PurchaseStatus.class);
        return status != null && status.purchased();
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record PurchaseStatus(boolean purchased) {
    }
}
