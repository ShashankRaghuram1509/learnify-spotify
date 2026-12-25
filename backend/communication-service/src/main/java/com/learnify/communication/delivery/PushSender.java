package com.learnify.communication.delivery;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.learnify.communication.config.CommunicationProperties;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

/**
 * Sends through Expo's push service (https://docs.expo.dev/push-notifications/sending-notifications/), which forwards
 * to Firebase on Android and APNs on iOS.
 */
@Component
public class PushSender {

    private final RestClient restClient;
    private final CommunicationProperties.Push config;

    public PushSender(RestClient.Builder builder, CommunicationProperties properties) {
        this.config = properties.getPush();
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(
                HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build());
        factory.setReadTimeout(Duration.ofSeconds(10));
        this.restClient = builder.clone().requestFactory(factory).build();
    }

    public boolean isEnabled() {
        return config.isEnabled();
    }

    /** @return false when the device no longer has the app, so its token should be forgotten */
    public boolean send(String token, String title, String body, String link) {
        Map<String, Object> message = new LinkedHashMap<>();
        message.put("to", token);
        message.put("title", title);
        message.put("body", body);
        message.put("sound", "default");
        message.put("channelId", "default");
        if (link != null) {
            message.put("data", Map.of("link", link));
        }
        PushResponse response = restClient.post().uri(config.getUrl()).contentType(MediaType.APPLICATION_JSON)
                .body(message).retrieve().body(PushResponse.class);
        PushTicket ticket = response == null ? null : response.data();
        if (ticket == null || "ok".equals(ticket.status())) {
            return true;
        }
        if (ticket.details() != null && "DeviceNotRegistered".equals(ticket.details().error())) {
            return false;
        }
        throw new IllegalStateException("Push service: " + ticket.message());
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record PushResponse(PushTicket data) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record PushTicket(String status, String message, PushDetails details) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record PushDetails(String error) {
    }
}
