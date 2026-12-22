package com.learnify.payment.web;

import com.learnify.payment.domain.Payment;
import com.learnify.payment.provider.PaymentProvider;
import com.learnify.payment.service.PaymentService;
import com.learnify.payment.web.PaymentDtos.CheckoutResult;
import com.learnify.payment.web.PaymentDtos.CompletionRequest;
import jakarta.validation.Valid;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Public hosted checkout. The payment id in the URL is a random UUID only the buyer's app knows. */
@RestController
@RequestMapping("/api/payments/checkout/{paymentId}")
@RequiredArgsConstructor
public class CheckoutController {

    private static final SecureRandom RANDOM = new SecureRandom();

    private final PaymentService paymentService;

    @GetMapping(produces = MediaType.TEXT_HTML_VALUE)
    public ResponseEntity<String> page(@PathVariable UUID paymentId) {
        Payment payment = paymentService.requireForCheckout(paymentId);
        PaymentProvider provider = paymentService.providerFor(payment);
        byte[] nonceBytes = new byte[18];
        RANDOM.nextBytes(nonceBytes);
        String nonce = Base64.getEncoder().encodeToString(nonceBytes);
        String csp = "default-src 'none'; script-src 'nonce-" + nonce + "' https://checkout.razorpay.com; "
                + "style-src 'unsafe-inline'; img-src 'self' data: https:; font-src https: data:; "
                + "connect-src 'self' https://*.razorpay.com; frame-src https://*.razorpay.com; "
                + "form-action 'self' https://*.razorpay.com; base-uri 'none'";
        return ResponseEntity.ok()
                .contentType(new MediaType(MediaType.TEXT_HTML, java.nio.charset.StandardCharsets.UTF_8))
                .cacheControl(CacheControl.noStore())
                .header("Content-Security-Policy", csp)
                .body(CheckoutPage.render(payment, provider.name(), provider.publicKey(), nonce));
    }

    @PostMapping("/complete")
    public CheckoutResult complete(@PathVariable UUID paymentId, @Valid @RequestBody CompletionRequest request) {
        return paymentService.complete(paymentId, request);
    }

    @PostMapping("/cancel")
    public CheckoutResult cancel(@PathVariable UUID paymentId) {
        return paymentService.cancel(paymentId);
    }
}
