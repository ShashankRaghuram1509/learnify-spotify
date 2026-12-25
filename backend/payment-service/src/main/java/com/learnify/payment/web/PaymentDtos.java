package com.learnify.payment.web;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class PaymentDtos {

    private PaymentDtos() {
    }

    public record PlanResponse(String name, BigDecimal price, String currency, List<String> features, boolean popular) {
    }

    /** Give either courseId or planName. returnUrl is where checkout sends the user afterwards. */
    public record CreateOrderRequest(UUID courseId, @Size(max = 40) String planName, @Size(max = 2048) String returnUrl) {
    }

    public record OrderResponse(
            UUID paymentId,
            String description,
            BigDecimal amount,
            String currency,
            String provider,
            String providerOrderId,
            String keyId,
            String checkoutUrl,
            String status) {
    }

    /** Proof of payment from the checkout. Razorpay fields are ignored by the simulated provider. */
    public record CompletionRequest(
            @Size(max = 100) String razorpayOrderId,
            @Size(max = 100) String razorpayPaymentId,
            @Size(max = 200) String razorpaySignature) {
    }

    public record VerifyRequest(
            @NotNull UUID paymentId,
            @Size(max = 100) String razorpayOrderId,
            @Size(max = 100) String razorpayPaymentId,
            @Size(max = 200) String razorpaySignature) {
    }

    public record CheckoutResult(UUID paymentId, String status, String redirectUrl) {
    }

    public record PaymentView(
            UUID id,
            UUID userId,
            String userName,
            String userEmail,
            UUID courseId,
            String courseTitle,
            String planName,
            String description,
            BigDecimal amount,
            String currency,
            String status,
            String provider,
            String providerPaymentId,
            /* A second payment for a course the buyer already owned; it needs a refund. */
            boolean duplicate,
            Instant createdAt,
            Instant completedAt,
            Instant refundedAt) {
    }

    public record RevenueStats(String currency, List<DayRevenue> perDay, List<Sales> plans, List<Sales> courses) {
    }

    public record DayRevenue(String day, BigDecimal plans, BigDecimal courses, long payments) {
    }

    public record Sales(String name, long sales, BigDecimal revenue) {
    }

    public record TeacherRevenue(String currency, BigDecimal total, BigDecimal last30Days, List<CourseSales> courses) {
    }

    public record CourseSales(UUID courseId, String courseTitle, long sales, BigDecimal revenue, BigDecimal last30Days) {
    }

    public record PurchaseStatus(boolean purchased) {
    }

    public record RevenueSummary(BigDecimal totalRevenue, BigDecimal last30DaysRevenue, long completedPayments,
                                 long failedPayments, String currency) {
    }
}
