package com.learnify.payment.service;

import com.learnify.payment.domain.Payment;
import com.learnify.payment.domain.PaymentRepository;
import com.learnify.payment.provider.PaymentProviders;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Finds payments that the provider captured but nobody told us about: the browser closed before the confirmation, or a
 * webhook was lost. Recent orders are checked often, older ones less and less, for three days.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class PaymentReconciler {

    private final PaymentRepository payments;
    private final PaymentProviders providers;
    private final PaymentService paymentService;

    @Scheduled(fixedDelayString = "${learnify.payments.reconcile-interval:60000}", initialDelay = 30000)
    public void run() {
        for (UUID id : payments.findDueForCheck()) {
            try {
                check(id);
            } catch (RuntimeException e) {
                log.warn("Could not check payment {} with the provider: {}", id, e.getMessage());
            }
        }
    }

    /** Asks the provider about one unconfirmed payment and completes it if the money was captured. */
    public void check(UUID paymentId) {
        Payment payment = paymentService.markChecked(paymentId);
        if (!payment.isUnconfirmed() || !providers.isAvailable(payment.getProvider())) {
            return;
        }
        providers.get(payment.getProvider()).findCapturedPayment(payment).ifPresent(providerPaymentId -> {
            log.info("Payment {} was captured by {} but not confirmed; completing it", paymentId, payment.getProvider());
            paymentService.completeCaptured(paymentId, providerPaymentId);
        });
    }
}
