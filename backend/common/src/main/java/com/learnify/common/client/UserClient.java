package com.learnify.common.client;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import java.time.Instant;
import org.springframework.web.client.RestClient;

/**
 * Calls user-service on behalf of the current user (their token is relayed).
 */
public class UserClient {

    private final RestClient restClient;

    public UserClient(RestClient restClient) {
        this.restClient = restClient;
    }

    public SubscriptionStatus mySubscription() {
        SubscriptionStatus status = restClient.get().uri("/api/users/me/subscription").retrieve().body(SubscriptionStatus.class);
        return status == null ? new SubscriptionStatus(null, null, false) : status;
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record SubscriptionStatus(String tier, Instant expiresAt, boolean active) {
    }
}
