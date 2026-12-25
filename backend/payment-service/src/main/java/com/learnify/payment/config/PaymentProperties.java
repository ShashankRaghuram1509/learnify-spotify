package com.learnify.payment.config;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;

@Getter
@Setter
@ConfigurationProperties(prefix = "learnify.payments")
public class PaymentProperties {

    /** razorpay or simulated. */
    private String provider = "simulated";

    /** The simulated provider completes payments without money moving. Only for local development. */
    private boolean allowSimulated;

    private String currency = "INR";

    /** Public URL of the API gateway; checkout pages are served under it. */
    private String publicBaseUrl = "http://localhost:8080";

    /**
     * Where checkout may send the user back to: app schemes such as "learnify://" (prefix match) or web origins such
     * as "https://app.example.com" (scheme and host must match; the port too when one is given).
     */
    private List<String> returnUrlPrefixes = new ArrayList<>();

    private Razorpay razorpay = new Razorpay();

    private List<Plan> plans = new ArrayList<>();

    public Optional<Plan> plan(String name) {
        return plans.stream().filter(p -> p.getName().equalsIgnoreCase(name.trim())).findFirst();
    }

    @Getter
    @Setter
    public static class Razorpay {
        private String keyId;
        private String keySecret;

        /** The secret entered with the webhook in the Razorpay dashboard. Webhooks are refused without it. */
        private String webhookSecret;

        private String apiBaseUrl = "https://api.razorpay.com";
    }

    @Getter
    @Setter
    public static class Plan {
        private String name;
        private BigDecimal price;
        private List<String> features = new ArrayList<>();
        private boolean popular;
    }
}
