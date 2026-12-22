package com.learnify.payment.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.learnify.common.web.ApiException;
import com.learnify.payment.config.PaymentProperties;
import java.util.List;
import org.junit.jupiter.api.Test;

class ReturnUrlPolicyTest {

    private final ReturnUrlPolicy policy = policy("learnify://", "exp://", "http://localhost", "https://app.learnify.test:443");

    private static ReturnUrlPolicy policy(String... allowed) {
        PaymentProperties properties = new PaymentProperties();
        properties.setReturnUrlPrefixes(List.of(allowed));
        return new ReturnUrlPolicy(properties);
    }

    @Test
    void acceptsAppSchemesAndAllowedOrigins() {
        assertThat(policy.validate("learnify://payment-result")).isEqualTo("learnify://payment-result");
        assertThat(policy.validate("exp://192.168.1.5:8081/--/payment-result")).isNotNull();
        assertThat(policy.validate("http://localhost:8081/payment-result?x=1")).isNotNull();
        assertThat(policy.validate("https://app.learnify.test:443/payment-result")).isNotNull();
        assertThat(policy.validate(null)).isNull();
        assertThat(policy.validate("  ")).isNull();
    }

    @Test
    void rejectsLookalikesAndOtherSites() {
        for (String url : List.of("http://localhost.evil.com/x", "https://evil.com/", "javascript:alert(1)",
                "http://user@localhost:8081/", "learnifyx://payment", "https://app.learnify.test:8443/",
                "https://localhost/", "//evil.com")) {
            assertThatThrownBy(() -> policy.validate(url)).as(url).isInstanceOf(ApiException.class);
        }
    }
}
