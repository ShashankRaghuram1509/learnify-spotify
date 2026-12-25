package com.learnify.communication.notify;

import com.learnify.common.events.CourseCompletedEvent;
import com.learnify.common.events.NotificationRequestedEvent;
import com.learnify.common.events.PasswordResetRequestedEvent;
import com.learnify.common.events.PaymentCompletedEvent;
import com.learnify.common.events.PaymentRefundedEvent;
import com.learnify.common.events.SubmissionGradedEvent;
import com.learnify.common.events.UserRegisteredEvent;
import com.learnify.common.messaging.ProcessedEvents;
import com.learnify.communication.domain.Recipients;
import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Turns domain events into notifications. Each event is handled once (see {@link ProcessedEvents}). */
@Component
@RequiredArgsConstructor
@Transactional
public class EventListeners {

    private final ProcessedEvents processed;
    private final Notifier notifier;
    private final Recipients recipients;

    @RabbitListener(queues = Queues.USER_REGISTERED)
    public void onUserRegistered(UserRegisteredEvent event) {
        if (!processed.markProcessed("user-registered:" + event.eventId())) {
            return;
        }
        recipients.remember(event.userId(), event.email(), event.fullName());
        boolean teacher = "teacher".equals(event.role());
        notifier.notify(event.userId(), "account", "Welcome to Learnify",
                teacher
                        ? "Your instructor account is ready. Create your first course, add lessons and publish it when you are happy with it."
                        : "Your account is ready. Browse the catalog, enroll in a course and pick up where you left off on any device.",
                teacher ? "/teach/course-form" : "/explore", true);
    }

    @RabbitListener(queues = Queues.PASSWORD_RESET)
    public void onPasswordReset(PasswordResetRequestedEvent event) {
        if (!processed.markProcessed("password-reset:" + event.eventId())) {
            return;
        }
        notifier.requiredEmail(event.email(), event.fullName(), "Your Learnify password code",
                "Your code is " + event.code() + "\n\nEnter it in the app to choose a new password. It works once and expires in "
                        + Math.max(1, Duration.between(Instant.now(), event.expiresAt()).toMinutes()) + " minutes.\n\n"
                        + "If you did not ask for this, ignore this email. Your password has not changed.",
                null, event.expiresAt());
    }

    @RabbitListener(queues = Queues.PAYMENT_COMPLETED)
    public void onPaymentCompleted(PaymentCompletedEvent event) {
        if (!processed.markProcessed("payment-completed:" + event.eventId())) {
            return;
        }
        recipients.remember(event.userId(), event.userEmail(), event.userName());
        boolean course = event.courseId() != null;
        notifier.notify(event.userId(), "payment", "Payment received",
                "We received " + money(event.amount(), event.currency()) + " for "
                        + (course ? event.courseTitle() + ". The course is now in your learning list."
                                  : "the " + event.planName() + " plan. It is active for one year.")
                        + "\n\nPayment reference: " + event.paymentId(),
                course ? "/learn/" + event.courseId() : "/payments", true);
    }

    @RabbitListener(queues = Queues.PAYMENT_REFUNDED)
    public void onPaymentRefunded(PaymentRefundedEvent event) {
        if (!processed.markProcessed("payment-refunded:" + event.eventId())) {
            return;
        }
        recipients.remember(event.userId(), event.userEmail(), event.userName());
        notifier.notify(event.userId(), "payment", "Payment refunded",
                money(event.amount(), event.currency()) + " for "
                        + (event.courseId() != null ? event.courseTitle() : "the " + event.planName() + " plan")
                        + " was refunded. Your bank decides how long it takes to arrive.", "/payments", true);
    }

    @RabbitListener(queues = Queues.SUBMISSION_GRADED)
    public void onSubmissionGraded(SubmissionGradedEvent event) {
        if (!processed.markProcessed("submission-graded:" + event.eventId())) {
            return;
        }
        String title = event.assignmentTitle() == null ? "Your work" : event.assignmentTitle();
        notifier.notify(event.studentId(), "grade", title + " was graded",
                "You scored " + event.marksObtained() + " out of " + event.totalMarks() + ".",
                "/assignment/" + event.assignmentId(), true);
    }

    @RabbitListener(queues = Queues.COURSE_COMPLETED)
    public void onCourseCompleted(CourseCompletedEvent event) {
        if (!processed.markProcessed("course-completed:" + event.eventId())) {
            return;
        }
        notifier.notify(event.studentId(), "certificate", "You completed " + event.courseTitle(),
                "Your certificate " + event.certificateNumber() + " is ready to download and share.", "/certificates", true);
    }

    @RabbitListener(queues = Queues.NOTIFICATION_REQUESTED)
    public void onNotificationRequested(NotificationRequestedEvent event) {
        if (!processed.markProcessed("notification:" + event.eventId())) {
            return;
        }
        if (event.email() != null) {
            recipients.remember(event.userId(), event.email(), null);
        }
        notifier.notify(event.userId(), event.type(), event.title(), event.body(), event.link(), event.sendEmail());
    }

    static String money(BigDecimal amount, String currency) {
        String number = amount.stripTrailingZeros().scale() <= 0
                ? String.format(Locale.ENGLISH, "%,d", amount.longValue())
                : String.format(Locale.ENGLISH, "%,.2f", amount);
        return ("INR".equals(currency) ? "₹" : currency + " ") + number;
    }
}
