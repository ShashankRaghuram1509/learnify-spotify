package com.learnify.payment.provider;

import com.learnify.payment.domain.Payment;
import com.learnify.payment.web.PaymentDtos.CompletionRequest;
import java.util.UUID;

/**
 * Completes payments without any money moving, so the purchase flow can be tried locally. Only registered when
 * learnify.payments.allow-simulated=true.
 */
public class SimulatedProvider implements PaymentProvider {

    @Override
    public String name() {
        return "simulated";
    }

    @Override
    public String createOrder(Payment payment) {
        return "sim_order_" + UUID.randomUUID().toString().replace("-", "").substring(0, 14);
    }

    @Override
    public void refund(Payment payment) {
        // No money moved, so there is nothing to send back.
    }

    @Override
    public String verify(Payment payment, CompletionRequest request) {
        return "sim_pay_" + UUID.randomUUID().toString().replace("-", "").substring(0, 14);
    }
}
