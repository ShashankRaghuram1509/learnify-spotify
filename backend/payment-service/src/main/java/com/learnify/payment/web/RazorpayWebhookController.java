package com.learnify.payment.web;

import com.learnify.common.web.ApiException;
import com.learnify.payment.config.PaymentProperties;
import com.learnify.payment.provider.RazorpayProvider;
import com.learnify.payment.service.PaymentService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Razorpay tells us here about captured payments and refunds, even when the buyer closed the checkout page. Set the
 * webhook in the Razorpay dashboard to /api/payments/webhooks/razorpay with the events payment.captured, order.paid and
 * refund.processed. The signature covers the raw body, so the body is read as text.
 */
@Slf4j
@RestController
@RequiredArgsConstructor
public class RazorpayWebhookController {

    private final PaymentProperties properties;
    private final PaymentService paymentService;
    private final JsonMapper jsonMapper;

    @PostMapping("/api/payments/webhooks/razorpay")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void receive(@RequestBody byte[] body, @RequestHeader(name = "X-Razorpay-Signature", required = false) String signature) {
        String secret = properties.getRazorpay().getWebhookSecret();
        if (!StringUtils.hasText(secret)) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "Webhooks are not configured");
        }
        if (!RazorpayProvider.isValidSignature(body, signature, secret)) {
            throw ApiException.unauthorized("Invalid webhook signature");
        }
        JsonNode event = jsonMapper.readTree(body);
        String type = event.path("event").asString("");
        JsonNode payment = event.path("payload").path("payment").path("entity");
        String orderId = payment.path("order_id").asString("");
        String paymentId = payment.path("id").asString("");
        switch (type) {
            case "payment.captured", "order.paid" ->
                    paymentService.completeFromWebhook(orderId, paymentId, payment.path("amount").asLong(0));
            case "refund.processed", "refund.created" -> {
                // A partial refund does not take access away.
                if (payment.path("amount_refunded").asLong(0) >= payment.path("amount").asLong(Long.MAX_VALUE)) {
                    paymentService.refundFromWebhook(orderId, paymentId);
                }
            }
            default -> log.debug("Ignoring Razorpay event {}", type);
        }
    }
}
