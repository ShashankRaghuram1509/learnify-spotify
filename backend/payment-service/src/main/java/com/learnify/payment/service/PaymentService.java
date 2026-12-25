package com.learnify.payment.service;

import com.learnify.common.client.CourseClient;
import com.learnify.common.client.CourseSummary;
import com.learnify.common.events.Events;
import com.learnify.common.events.NotificationRequestedEvent;
import com.learnify.common.events.PaymentCompletedEvent;
import com.learnify.common.events.PaymentRefundedEvent;
import com.learnify.common.messaging.OutboxService;
import com.learnify.common.security.AuthUser;
import com.learnify.common.web.ApiException;
import com.learnify.common.web.PageResponse;
import com.learnify.payment.config.PaymentProperties;
import com.learnify.payment.domain.Payment;
import com.learnify.payment.domain.PaymentRepository;
import com.learnify.payment.provider.PaymentProvider;
import com.learnify.payment.provider.PaymentProviders;
import com.learnify.payment.web.PaymentDtos.CheckoutResult;
import com.learnify.payment.web.PaymentDtos.CompletionRequest;
import com.learnify.payment.web.PaymentDtos.CreateOrderRequest;
import com.learnify.payment.web.PaymentDtos.OrderResponse;
import com.learnify.payment.web.PaymentDtos.PaymentView;
import com.learnify.payment.web.PaymentDtos.PlanResponse;
import com.learnify.payment.web.PaymentDtos.RevenueSummary;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Prices are always computed here (course price or plan price), never taken from the client. A completed payment
 * publishes PaymentCompletedEvent: user-service activates plans, enrollment-service enrolls course buyers.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class PaymentService {

    private final PaymentRepository payments;
    private final PaymentProviders providers;
    private final PaymentProperties properties;
    private final ReturnUrlPolicy returnUrlPolicy;
    private final CourseClient courseClient;
    private final OutboxService outbox;
    private final TransactionTemplate tx;

    public List<PlanResponse> plans() {
        return properties.getPlans().stream()
                .map(p -> new PlanResponse(p.getName(), p.getPrice(), properties.getCurrency(), List.copyOf(p.getFeatures()),
                        p.isPopular()))
                .toList();
    }

    public OrderResponse createOrder(AuthUser user, CreateOrderRequest request) {
        boolean course = request.courseId() != null;
        boolean plan = request.planName() != null && !request.planName().isBlank();
        if (course == plan) {
            throw ApiException.badRequest("Choose either a course or a plan");
        }
        String returnUrl = returnUrlPolicy.validate(request.returnUrl());
        PaymentProvider provider = providers.active();
        Payment payment;
        if (course) {
            CourseSummary summary = courseClient.findSummary(request.courseId())
                    .orElseThrow(() -> ApiException.notFound("Course not found"));
            if (!summary.requiresAccess()) {
                throw ApiException.badRequest("This course is free: enroll directly");
            }
            if (!summary.published()) {
                throw ApiException.notFound("Course not found");
            }
            if (user.id().equals(summary.teacherId())) {
                throw ApiException.badRequest("You teach this course");
            }
            if (payments.existsByUserIdAndCourseIdAndStatus(user.id(), summary.id(), Payment.COMPLETED)) {
                throw ApiException.conflict("You already bought this course");
            }
            BigDecimal price = summary.price().setScale(2, RoundingMode.HALF_UP);
            // Opening checkout again continues the same order, so two tabs cannot be charged for two orders.
            Optional<Payment> open = payments.findOpenCourseOrders(user.id(), summary.id(), provider.name(), price)
                    .stream().findFirst();
            if (open.isPresent()) {
                payments.updateReturnUrl(open.get().getId(), returnUrl);
                return orderResponse(open.get(), provider);
            }
            payment = Payment.forCourse(user, summary.id(), summary.title(), summary.teacherId(), price, properties.getCurrency());
        } else {
            PaymentProperties.Plan selected = properties.plan(request.planName())
                    .orElseThrow(() -> ApiException.badRequest("Unknown plan"));
            payment = Payment.forPlan(user, selected.getName(), selected.getPrice().setScale(2, RoundingMode.HALF_UP),
                    properties.getCurrency());
        }
        payment.setReturnUrl(returnUrl);
        payment.setProvider(provider.name());
        payment.setProviderOrderId(provider.createOrder(payment));
        return orderResponse(payments.save(payment), provider);
    }

    private OrderResponse orderResponse(Payment payment, PaymentProvider provider) {
        return new OrderResponse(payment.getId(), payment.description(), payment.getAmount(), payment.getCurrency(),
                provider.name(), payment.getProviderOrderId(), provider.publicKey(), checkoutUrl(payment.getId()),
                payment.getStatus());
    }

    /** Completes a payment from the checkout page (public: the proof of payment is the provider's signature). */
    @Transactional
    public CheckoutResult complete(UUID paymentId, CompletionRequest request) {
        Payment payment = payments.findForUpdate(paymentId).orElseThrow(() -> ApiException.notFound("Payment not found"));
        return completeLocked(payment, request);
    }

    /** Completes a payment confirmed inside the app (for example by a native checkout SDK). */
    @Transactional
    public CheckoutResult verify(AuthUser user, UUID paymentId, CompletionRequest request) {
        Payment payment = payments.findForUpdate(paymentId).orElseThrow(() -> ApiException.notFound("Payment not found"));
        if (!payment.getUserId().equals(user.id())) {
            throw ApiException.notFound("Payment not found");
        }
        return completeLocked(payment, request);
    }

    @Transactional
    public CheckoutResult cancel(UUID paymentId) {
        Payment payment = payments.findForUpdate(paymentId).orElseThrow(() -> ApiException.notFound("Payment not found"));
        if (Payment.CREATED.equals(payment.getStatus())) {
            payment.setStatus(Payment.FAILED);
            payment.setFailureReason("Cancelled at checkout");
        }
        return result(payment, payment.isCompleted() ? "success" : "cancelled");
    }

    @Transactional(readOnly = true)
    public Payment requireForCheckout(UUID paymentId) {
        return payments.findById(paymentId).orElseThrow(() -> ApiException.notFound("Payment not found"));
    }

    @Transactional(readOnly = true)
    public PaymentView get(AuthUser user, UUID paymentId) {
        Payment payment = payments.findById(paymentId).orElseThrow(() -> ApiException.notFound("Payment not found"));
        if (!user.isAdmin() && !payment.getUserId().equals(user.id())) {
            throw ApiException.notFound("Payment not found");
        }
        return view(payment);
    }

    @Transactional(readOnly = true)
    public List<PaymentView> mine(AuthUser user) {
        return payments.findByUserIdOrderByCreatedAtDesc(user.id()).stream().map(PaymentService::view).toList();
    }

    @Transactional(readOnly = true)
    public boolean hasPurchased(AuthUser user, UUID courseId) {
        return payments.existsByUserIdAndCourseIdAndStatus(user.id(), courseId, Payment.COMPLETED);
    }

    @Transactional(readOnly = true)
    public PageResponse<PaymentView> all(String status, Pageable pageable) {
        return PageResponse.of(status == null || status.isBlank()
                ? payments.findAll(pageable)
                : payments.findByStatus(status, pageable), PaymentService::view);
    }

    @Transactional(readOnly = true)
    public RevenueSummary summary() {
        return new RevenueSummary(payments.totalRevenue(), payments.revenueSince(Instant.now().minus(Duration.ofDays(30))),
                payments.countByStatus(Payment.COMPLETED), payments.countByStatus(Payment.FAILED), properties.getCurrency());
    }

    public String checkoutUrl(UUID paymentId) {
        String base = properties.getPublicBaseUrl();
        return (base.endsWith("/") ? base.substring(0, base.length() - 1) : base) + "/api/payments/checkout/" + paymentId;
    }

    public PaymentProvider providerFor(Payment payment) {
        return providers.get(payment.getProvider());
    }

    private CheckoutResult completeLocked(Payment payment, CompletionRequest request) {
        if (payment.isCompleted()) {
            return result(payment, "success");
        }
        if (Payment.REFUNDED.equals(payment.getStatus())) {
            throw ApiException.conflict("This payment was refunded");
        }
        // Proof of payment counts even after a cancel: the buyer may have paid in another tab, or approved UPI late.
        String providerPaymentId = providers.get(payment.getProvider()).verify(payment, request);
        markCompleted(payment, providerPaymentId);
        return result(payment, "success");
    }

    /** Records an unconfirmed payment that the provider says it captured. */
    @Transactional
    public void completeCaptured(UUID paymentId, String providerPaymentId) {
        payments.findForUpdate(paymentId).filter(Payment::isUnconfirmed).ifPresent(p -> markCompleted(p, providerPaymentId));
    }

    @Transactional
    public void completeFromWebhook(String orderId, String providerPaymentId, long amountMinor) {
        payments.findByOrderForUpdate("razorpay", orderId).filter(Payment::isUnconfirmed).ifPresent(payment -> {
            if (payment.getAmount().movePointRight(2).longValueExact() != amountMinor) {
                log.error("Webhook for payment {} has a different amount ({}); not completing it", payment.getId(), amountMinor);
                return;
            }
            markCompleted(payment, providerPaymentId);
        });
    }

    @Transactional
    public void refundFromWebhook(String orderId, String providerPaymentId) {
        payments.findByOrderForUpdate("razorpay", orderId)
                .filter(p -> p.isCompleted() && providerPaymentId.equals(p.getProviderPaymentId()))
                .ifPresent(this::markRefunded);
    }

    /** Sends the money back through the provider, then ends what the payment gave access to. */
    public PaymentView refund(UUID paymentId) {
        Payment payment = payments.findById(paymentId).orElseThrow(() -> ApiException.notFound("Payment not found"));
        if (!payment.isCompleted()) {
            throw ApiException.conflict("Only a completed payment can be refunded");
        }
        providers.get(payment.getProvider()).refund(payment);
        return tx.execute(status -> {
            Payment locked = payments.findForUpdate(paymentId).orElseThrow();
            if (locked.isCompleted()) {
                markRefunded(locked);
            }
            return view(locked);
        });
    }

    @Transactional
    public Payment markChecked(UUID paymentId) {
        Payment payment = payments.findForUpdate(paymentId).orElseThrow(() -> ApiException.notFound("Payment not found"));
        payment.setLastCheckedAt(Instant.now());
        return payment;
    }

    private void markRefunded(Payment payment) {
        Instant now = Instant.now();
        payment.setStatus(Payment.REFUNDED);
        payment.setRefundedAt(now);
        if (payment.isDuplicate()) {
            // The first payment still stands, so access stays.
            outbox.enqueue(Events.NOTIFICATION_REQUESTED, NotificationRequestedEvent.of(payment.getUserId(), "payment",
                    "Second payment refunded", "Your second payment for " + payment.getCourseTitle()
                            + " was refunded. You keep your course.", "/payments", true));
        } else {
            outbox.enqueue(Events.PAYMENT_REFUNDED, new PaymentRefundedEvent(UUID.randomUUID(), payment.getId(),
                    payment.getUserId(), payment.getUserName(), payment.getUserEmail(), payment.getCourseId(),
                    payment.getCourseTitle(), payment.getPlanName(), payment.getAmount(), payment.getCurrency(), now));
        }
        log.info("Payment {} refunded", payment.getId());
    }

    private void markCompleted(Payment payment, String providerPaymentId) {
        Instant now = Instant.now();
        if (payment.getCourseId() != null) {
            payments.lockPurchase(payment.getUserId() + ":" + payment.getCourseId());
            payment.setDuplicate(payments.existsByUserIdAndCourseIdAndStatus(payment.getUserId(), payment.getCourseId(),
                    Payment.COMPLETED));
        }
        payment.setStatus(Payment.COMPLETED);
        payment.setFailureReason(null);
        payment.setProviderPaymentId(providerPaymentId);
        payment.setCompletedAt(now);
        if (payment.isDuplicate()) {
            log.error("Payment {} is a second payment for a course the buyer owns. Refund it in the admin console", payment.getId());
            outbox.enqueue(Events.NOTIFICATION_REQUESTED, NotificationRequestedEvent.of(payment.getUserId(), "payment",
                    "You paid twice for a course", "We received a second payment for " + payment.getCourseTitle()
                            + ", which you already own. We will refund it.", "/payments", true));
            return;
        }
        outbox.enqueue(Events.PAYMENT_COMPLETED, new PaymentCompletedEvent(UUID.randomUUID(), payment.getId(),
                payment.getUserId(), payment.getUserName(), payment.getUserEmail(), payment.getCourseId(),
                payment.getCourseTitle(), payment.getPlanName(), payment.getAmount(), payment.getCurrency(), now));
        log.info("Payment {} completed ({} {} for {})", payment.getId(), payment.getAmount(), payment.getCurrency(),
                payment.description());
    }

    private static CheckoutResult result(Payment payment, String outcome) {
        String redirect = null;
        if (payment.getReturnUrl() != null) {
            String separator = payment.getReturnUrl().contains("?") ? "&" : "?";
            redirect = payment.getReturnUrl() + separator + "paymentId=" + payment.getId()
                    + "&status=" + URLEncoder.encode(outcome, StandardCharsets.UTF_8);
        }
        return new CheckoutResult(payment.getId(), payment.getStatus(), redirect);
    }

    static PaymentView view(Payment p) {
        return new PaymentView(p.getId(), p.getUserId(), p.getUserName(), p.getUserEmail(), p.getCourseId(),
                p.getCourseTitle(), p.getPlanName(), p.description(), p.getAmount(), p.getCurrency(), p.getStatus(),
                p.getProvider(), p.getProviderPaymentId(), p.isDuplicate(), p.getCreatedAt(), p.getCompletedAt(), p.getRefundedAt());
    }
}
