package com.learnify.payment.web;

import com.learnify.common.security.AuthUser;
import com.learnify.payment.service.PaymentReconciler;
import com.learnify.payment.service.PaymentService;
import com.learnify.payment.service.PaymentStatsService;
import com.learnify.payment.web.PaymentDtos.CheckoutResult;
import com.learnify.payment.web.PaymentDtos.CompletionRequest;
import com.learnify.payment.web.PaymentDtos.CreateOrderRequest;
import com.learnify.payment.web.PaymentDtos.OrderResponse;
import com.learnify.payment.web.PaymentDtos.PaymentView;
import com.learnify.payment.web.PaymentDtos.PlanResponse;
import com.learnify.payment.web.PaymentDtos.PurchaseStatus;
import com.learnify.payment.web.PaymentDtos.TeacherRevenue;
import com.learnify.payment.web.PaymentDtos.VerifyRequest;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/payments")
@RequiredArgsConstructor
public class PaymentController {

    private final PaymentService paymentService;
    private final PaymentStatsService statsService;
    private final PaymentReconciler reconciler;

    @GetMapping("/plans")
    public List<PlanResponse> plans() {
        return paymentService.plans();
    }

    /** Starts a purchase. Open checkoutUrl in a browser; it returns to returnUrl when done. */
    @PostMapping("/orders")
    @ResponseStatus(HttpStatus.CREATED)
    public OrderResponse createOrder(AuthUser user, @Valid @RequestBody CreateOrderRequest request) {
        return paymentService.createOrder(user, request);
    }

    @PostMapping("/verify")
    public CheckoutResult verify(AuthUser user, @Valid @RequestBody VerifyRequest request) {
        return paymentService.verify(user, request.paymentId(), new CompletionRequest(request.razorpayOrderId(),
                request.razorpayPaymentId(), request.razorpaySignature()));
    }

    @GetMapping("/me")
    public List<PaymentView> mine(AuthUser user) {
        return paymentService.mine(user);
    }

    /** Used by enrollment-service to check a course purchase. */
    @GetMapping("/me/courses/{courseId}")
    public PurchaseStatus purchased(AuthUser user, @PathVariable UUID courseId) {
        return new PurchaseStatus(paymentService.hasPurchased(user, courseId));
    }

    /** What students paid for the calling teacher's courses. */
    @GetMapping("/teaching/revenue")
    @PreAuthorize("hasRole('teacher')")
    public TeacherRevenue teacherRevenue(AuthUser user) {
        return statsService.teacherRevenue(user.id());
    }

    /** Asks the provider now, for a buyer who is looking at an unconfirmed payment. */
    @PostMapping("/{paymentId}/refresh")
    public PaymentView refresh(AuthUser user, @PathVariable UUID paymentId) {
        PaymentView payment = paymentService.get(user, paymentId);
        if ("completed".equals(payment.status()) || "refunded".equals(payment.status())) {
            return payment;
        }
        reconciler.check(paymentId);
        return paymentService.get(user, paymentId);
    }

    @GetMapping("/{paymentId}")
    public PaymentView get(AuthUser user, @PathVariable UUID paymentId) {
        return paymentService.get(user, paymentId);
    }
}
