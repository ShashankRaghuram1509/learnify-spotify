package com.learnify.payment.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.learnify.common.client.CourseClient;
import com.learnify.common.events.Events;
import com.learnify.common.messaging.OutboxService;
import com.learnify.common.security.AuthUser;
import com.learnify.common.web.ApiException;
import com.learnify.payment.config.PaymentProperties;
import com.learnify.payment.domain.Payment;
import com.learnify.payment.domain.PaymentRepository;
import com.learnify.payment.provider.PaymentProviders;
import com.learnify.payment.web.PaymentDtos.CompletionRequest;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.HexFormat;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.client.RestClient;

class PaymentServiceTest {

    private static final String SECRET = "test-key-for-unit-tests";

    private final PaymentRepository payments = mock(PaymentRepository.class);
    private final OutboxService outbox = mock(OutboxService.class);
    private final AuthUser buyer = new AuthUser(UUID.randomUUID(), "student@learnify.test", "Student", Set.of("student"));
    private PaymentService service;
    private Payment payment;

    @BeforeEach
    void setUp() {
        PaymentProperties properties = new PaymentProperties();
        properties.setProvider("razorpay");
        properties.getRazorpay().setKeyId("key");
        properties.getRazorpay().setKeySecret(SECRET);
        service = new PaymentService(payments, new PaymentProviders(properties, RestClient.builder()), properties,
                new ReturnUrlPolicy(properties), mock(CourseClient.class), outbox, mock(TransactionTemplate.class));
        payment = Payment.forCourse(buyer, UUID.randomUUID(), "Algebra", UUID.randomUUID(), new BigDecimal("499.00"), "INR");
        payment.setProvider("razorpay");
        payment.setProviderOrderId("order_1");
        when(payments.findForUpdate(payment.getId())).thenReturn(Optional.of(payment));
        when(payments.findByOrderForUpdate("razorpay", "order_1")).thenReturn(Optional.of(payment));
    }

    private static CompletionRequest proof() throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(SECRET.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        String signature = HexFormat.of().formatHex(mac.doFinal("order_1|pay_1".getBytes(StandardCharsets.UTF_8)));
        return new CompletionRequest("order_1", "pay_1", signature);
    }

    @Test
    void aPaymentMadeAfterCancellingStillCounts() throws Exception {
        service.cancel(payment.getId());
        assertThat(payment.getStatus()).isEqualTo(Payment.FAILED);

        assertThat(service.complete(payment.getId(), proof()).status()).isEqualTo(Payment.COMPLETED);
        verify(outbox).enqueue(eq(Events.PAYMENT_COMPLETED), any());
    }

    @Test
    void aCancelledPaymentIsNotCompletedWithoutProof() {
        service.cancel(payment.getId());

        assertThatThrownBy(() -> service.complete(payment.getId(), new CompletionRequest("order_1", "pay_1", "00")))
                .isInstanceOf(ApiException.class);
        assertThat(payment.getStatus()).isEqualTo(Payment.FAILED);
        verify(outbox, never()).enqueue(any(), any());
    }

    @Test
    void aSecondPaymentForAnOwnedCourseIsFlaggedAndGivesNothing() throws Exception {
        when(payments.existsByUserIdAndCourseIdAndStatus(buyer.id(), payment.getCourseId(), Payment.COMPLETED)).thenReturn(true);

        service.complete(payment.getId(), proof());

        assertThat(payment.isDuplicate()).isTrue();
        verify(outbox, never()).enqueue(eq(Events.PAYMENT_COMPLETED), any());
        verify(outbox).enqueue(eq(Events.NOTIFICATION_REQUESTED), any());
    }

    @Test
    void refundingADuplicateKeepsAccessAndRefundingTheOnlyPaymentEndsIt() throws Exception {
        service.complete(payment.getId(), proof());
        payment.setDuplicate(true);
        service.refundFromWebhook("order_1", "pay_1");
        assertThat(payment.getStatus()).isEqualTo(Payment.REFUNDED);
        verify(outbox, never()).enqueue(eq(Events.PAYMENT_REFUNDED), any());

        payment.setStatus(Payment.COMPLETED);
        payment.setDuplicate(false);
        service.refundFromWebhook("order_1", "pay_1");
        verify(outbox).enqueue(eq(Events.PAYMENT_REFUNDED), any());
    }

    @Test
    void aWebhookWithAnotherAmountIsIgnoredAndTheRightOneCompletesOnce() {
        service.completeFromWebhook("order_1", "pay_1", 100);
        assertThat(payment.getStatus()).isEqualTo(Payment.CREATED);

        service.completeFromWebhook("order_1", "pay_1", 49900);
        service.completeFromWebhook("order_1", "pay_1", 49900);
        assertThat(payment.isCompleted()).isTrue();
        verify(outbox).enqueue(eq(Events.PAYMENT_COMPLETED), any());
    }
}
