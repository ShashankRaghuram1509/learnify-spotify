package com.learnify.payment.provider;

import com.learnify.payment.domain.Payment;
import com.learnify.payment.web.PaymentDtos.CompletionRequest;
import java.util.Optional;

/** A payment gateway. Amounts are never taken from the client: they come from the stored payment. */
public interface PaymentProvider {

    String name();

    /** Creates the provider-side order and returns its id. */
    String createOrder(Payment payment);

    /**
     * Checks the client's proof of payment and returns the provider's payment id.
     *
     * @throws com.learnify.common.web.ApiException when the proof is not valid
     */
    String verify(Payment payment, CompletionRequest request);

    /** Asks the provider whether the order was paid; returns its payment id if the money was captured. */
    default Optional<String> findCapturedPayment(Payment payment) {
        return Optional.empty();
    }

    /** Sends the full amount back to the buyer. */
    void refund(Payment payment);

    /** Public key id the browser checkout needs, if any. */
    default String publicKey() {
        return null;
    }
}
