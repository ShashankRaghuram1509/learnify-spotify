package com.learnify.payment.domain;

import com.learnify.common.persistence.BaseEntity;
import com.learnify.common.security.AuthUser;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@Entity
@Table(name = "payments")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Payment extends BaseEntity {

    public static final String CREATED = "created";
    public static final String COMPLETED = "completed";
    public static final String FAILED = "failed";
    public static final String REFUNDED = "refunded";

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "user_name", length = 200)
    private String userName;

    @Column(name = "user_email", length = 320)
    private String userEmail;

    /** Set for a course purchase. */
    @Column(name = "course_id")
    private UUID courseId;

    @Column(name = "course_title", length = 200)
    private String courseTitle;

    /** The teacher of the course that was bought. */
    @Column(name = "teacher_id")
    private UUID teacherId;

    /** Set for a subscription plan. */
    @Column(name = "plan_name", length = 40)
    private String planName;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal amount;

    @Column(nullable = false, length = 3)
    private String currency;

    @Column(nullable = false, length = 20)
    private String status = CREATED;

    @Column(nullable = false, length = 20)
    private String provider;

    @Column(name = "provider_order_id", length = 100)
    private String providerOrderId;

    @Column(name = "provider_payment_id", length = 100)
    private String providerPaymentId;

    @Column(name = "return_url")
    private String returnUrl;

    @Column(name = "failure_reason")
    private String failureReason;

    @Column(name = "completed_at")
    private Instant completedAt;

    /** The buyer already owned this course, so the payment has to be refunded. */
    @Column(nullable = false)
    private boolean duplicate;

    @Column(name = "refunded_at")
    private Instant refundedAt;

    /** When the provider was last asked about this unconfirmed payment. */
    @Column(name = "last_checked_at")
    private Instant lastCheckedAt;

    private Payment(AuthUser user, BigDecimal amount, String currency) {
        this.userId = user.id();
        this.userName = user.displayName();
        this.userEmail = user.email();
        this.amount = amount;
        this.currency = currency;
    }

    public static Payment forCourse(AuthUser user, UUID courseId, String courseTitle, UUID teacherId, BigDecimal amount,
                                    String currency) {
        Payment payment = new Payment(user, amount, currency);
        payment.courseId = courseId;
        payment.courseTitle = courseTitle;
        payment.teacherId = teacherId;
        return payment;
    }

    public static Payment forPlan(AuthUser user, String planName, BigDecimal amount, String currency) {
        Payment payment = new Payment(user, amount, currency);
        payment.planName = planName;
        return payment;
    }

    public boolean isCompleted() {
        return COMPLETED.equals(status);
    }

    /** Not paid as far as we know. A cancelled checkout counts too: the provider may still capture its order. */
    public boolean isUnconfirmed() {
        return CREATED.equals(status) || FAILED.equals(status);
    }

    public String description() {
        return courseId != null ? courseTitle : planName + " plan (1 year)";
    }
}
