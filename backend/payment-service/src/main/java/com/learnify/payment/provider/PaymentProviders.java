package com.learnify.payment.provider;

import com.learnify.common.web.ApiException;
import com.learnify.payment.config.PaymentProperties;
import jakarta.annotation.PostConstruct;
import java.util.HashMap;
import java.util.Map;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

/** The configured payment providers; the active one handles new orders. */
@Slf4j
@Component
public class PaymentProviders {

    private final PaymentProperties properties;
    private final Map<String, PaymentProvider> providers = new HashMap<>();

    public PaymentProviders(PaymentProperties properties, RestClient.Builder builder) {
        this.properties = properties;
        if (RazorpayProvider.isConfigured(properties.getRazorpay())) {
            providers.put("razorpay", new RazorpayProvider(properties.getRazorpay(), builder));
        }
        if (properties.isAllowSimulated()) {
            providers.put("simulated", new SimulatedProvider());
        }
    }

    @PostConstruct
    void report() {
        if (providers.containsKey(properties.getProvider())) {
            log.info("Payment provider: {}", properties.getProvider());
        } else {
            log.warn("Payment provider '{}' is not available (Razorpay needs RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET;"
                    + " the simulated provider needs PAYMENTS_ALLOW_SIMULATED=true). Payments are disabled.",
                    properties.getProvider());
        }
        if (providers.containsKey("simulated")) {
            log.warn("Simulated payments are enabled: purchases complete without money moving. Never enable this in production.");
        }
    }

    public boolean isAvailable(String name) {
        return providers.containsKey(name);
    }

    public PaymentProvider active() {
        return get(properties.getProvider());
    }

    public PaymentProvider get(String name) {
        PaymentProvider provider = providers.get(name);
        if (provider == null) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "Payments are not available right now");
        }
        return provider;
    }
}
