package com.learnify.payment.provider;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.learnify.common.security.AuthUser;
import com.learnify.common.web.ApiException;
import com.learnify.payment.config.PaymentProperties;
import com.learnify.payment.domain.Payment;
import com.learnify.payment.web.PaymentDtos.CompletionRequest;
import java.math.BigDecimal;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.client.RestClient;

class RazorpayProviderTest {

    private static final String SECRET = "test_secret_for_unit_tests";

    private RazorpayProvider provider;
    private Payment payment;

    @BeforeEach
    void setUp() {
        PaymentProperties.Razorpay config = new PaymentProperties.Razorpay();
        config.setKeyId("rzp_test_key");
        config.setKeySecret(SECRET);
        provider = new RazorpayProvider(config, RestClient.builder());
        AuthUser user = new AuthUser(UUID.randomUUID(), "student@learnify.test", "Student", Set.of("student"));
        payment = Payment.forPlan(user, "Premium", new BigDecimal("2999.00"), "INR");
        payment.setProviderOrderId("order_ABC123");
    }

    @Test
    void signatureMatchesKnownHmacSha256Vector() {
        // echo -n "order_ABC123|pay_XYZ789" | openssl dgst -sha256 -hmac test_secret_for_unit_tests
        assertThat(RazorpayProvider.sign("order_ABC123|pay_XYZ789", SECRET))
                .isEqualTo("a2f9938a422a13fac5f1df1b76344ab3054fc4c44d081e7925b61193a062358a");
    }

    @Test
    void acceptsAValidSignature() {
        String signature = RazorpayProvider.sign("order_ABC123|pay_XYZ789", SECRET);
        assertThat(provider.verify(payment, new CompletionRequest("order_ABC123", "pay_XYZ789", signature)))
                .isEqualTo("pay_XYZ789");
    }

    @Test
    void rejectsTamperedSignaturesAndOtherOrders() {
        String signature = RazorpayProvider.sign("order_ABC123|pay_XYZ789", SECRET);
        assertThatThrownBy(() -> provider.verify(payment, new CompletionRequest("order_ABC123", "pay_OTHER", signature)))
                .isInstanceOf(ApiException.class);
        assertThatThrownBy(() -> provider.verify(payment, new CompletionRequest("order_OTHER", "pay_XYZ789",
                RazorpayProvider.sign("order_OTHER|pay_XYZ789", SECRET)))).isInstanceOf(ApiException.class);
        assertThatThrownBy(() -> provider.verify(payment, new CompletionRequest("order_ABC123", "pay_XYZ789",
                RazorpayProvider.sign("order_ABC123|pay_XYZ789", "wrong-secret")))).isInstanceOf(ApiException.class);
        assertThatThrownBy(() -> provider.verify(payment, new CompletionRequest(null, null, null)))
                .isInstanceOf(ApiException.class);
    }
}
