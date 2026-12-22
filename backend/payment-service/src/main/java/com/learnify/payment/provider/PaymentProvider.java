package com.learnify.payment.provider;

import com.learnify.payment.domain.Payment;
import com.learnify.payment.web.PaymentDtos.CompletionRequest;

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

    /** Public key id the browser checkout needs, if any. */
    default String publicKey() {
        return null;
    }
}
