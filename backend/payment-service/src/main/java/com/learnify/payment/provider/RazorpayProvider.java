package com.learnify.payment.provider;

import com.learnify.common.web.ApiException;
import com.learnify.payment.config.PaymentProperties;
import com.learnify.payment.domain.Payment;
import com.learnify.payment.web.PaymentDtos.CompletionRequest;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import java.net.http.HttpClient;
import java.nio.charset.StandardCharsets;
import java.security.InvalidKeyException;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.Map;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/**
 * Razorpay Orders API (https://razorpay.com/docs/api/orders/) and checkout signature verification:
 * signature = hex(HMAC-SHA256(order_id + "|" + payment_id, key_secret)).
 */
public class RazorpayProvider implements PaymentProvider {

    private final PaymentProperties.Razorpay config;
    private final RestClient restClient;

    public RazorpayProvider(PaymentProperties.Razorpay config, RestClient.Builder builder) {
        this.config = config;
        JdkClientHttpRequestFactory requestFactory = new JdkClientHttpRequestFactory(
                HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build());
        requestFactory.setReadTimeout(Duration.ofSeconds(15));
        // A fresh client: the user's bearer token must never be relayed to the payment gateway.
        this.restClient = builder.clone()
                .baseUrl(config.getApiBaseUrl())
                .requestFactory(requestFactory)
                .defaultHeaders(headers -> headers.setBasicAuth(config.getKeyId(), config.getKeySecret()))
                .build();
    }

    public static boolean isConfigured(PaymentProperties.Razorpay config) {
        return StringUtils.hasText(config.getKeyId()) && StringUtils.hasText(config.getKeySecret());
    }

    @Override
    public String name() {
        return "razorpay";
    }

    @Override
    public String publicKey() {
        return config.getKeyId();
    }

    @Override
    public String createOrder(Payment payment) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("amount", payment.getAmount().movePointRight(2).longValueExact());
        body.put("currency", payment.getCurrency());
        body.put("receipt", payment.getId().toString());
        body.put("notes", Map.of("paymentId", payment.getId().toString(), "item", payment.description()));
        try {
            RazorpayOrder order = restClient.post().uri("/v1/orders")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(RazorpayOrder.class);
            if (order == null || !StringUtils.hasText(order.id())) {
                throw new ApiException(HttpStatus.BAD_GATEWAY, "The payment gateway returned no order");
            }
            return order.id();
        } catch (RestClientException e) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, "Could not create the order with the payment gateway");
        }
    }

    @Override
    public String verify(Payment payment, CompletionRequest request) {
        if (!StringUtils.hasText(request.razorpayOrderId()) || !StringUtils.hasText(request.razorpayPaymentId())
                || !StringUtils.hasText(request.razorpaySignature())) {
            throw ApiException.badRequest("Missing payment confirmation");
        }
        if (!request.razorpayOrderId().equals(payment.getProviderOrderId())) {
            throw ApiException.badRequest("The confirmation is for a different order");
        }
        String expected = sign(request.razorpayOrderId() + "|" + request.razorpayPaymentId(), config.getKeySecret());
        if (!MessageDigest.isEqual(expected.getBytes(StandardCharsets.UTF_8),
                request.razorpaySignature().getBytes(StandardCharsets.UTF_8))) {
            throw ApiException.badRequest("Payment signature is not valid");
        }
        return request.razorpayPaymentId();
    }

    static String sign(String payload, String secret) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            return HexFormat.of().formatHex(mac.doFinal(payload.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException | InvalidKeyException e) {
            throw new IllegalStateException("HMAC-SHA256 unavailable", e);
        }
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record RazorpayOrder(String id, String status) {
    }
}
