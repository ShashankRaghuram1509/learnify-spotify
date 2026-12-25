package com.learnify.communication.delivery;

import com.learnify.communication.config.CommunicationProperties;
import com.learnify.communication.delivery.DeliveryQueue.Delivery;
import com.learnify.communication.domain.Recipients;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@RequiredArgsConstructor
public class DeliveryWorker {

    private final DeliveryQueue queue;
    private final ObjectProvider<EmailSender> emailSender;
    private final PushSender pushSender;
    private final Recipients recipients;
    private final CommunicationProperties properties;

    @Scheduled(fixedDelayString = "${learnify.communication.delivery-interval:2000}", initialDelay = 5000)
    public void sendDue() {
        for (Delivery delivery : queue.claimDue()) {
            try {
                if ("push".equals(delivery.channel())) {
                    push(delivery);
                } else {
                    email(delivery);
                }
                queue.markSent(delivery.id());
            } catch (RuntimeException e) {
                log.warn("Could not send {} {} (attempt {}): {}", delivery.channel(), delivery.id(), delivery.attempts(),
                        e.getMessage());
                queue.markFailed(delivery, e.getMessage(), false);
            }
        }
    }

    @Scheduled(cron = "${learnify.communication.cleanup-cron:0 45 3 * * *}")
    public void cleanUp() {
        queue.deleteOld();
    }

    private void push(Delivery delivery) {
        if (!pushSender.send(delivery.target(), delivery.subject(), delivery.text(), delivery.link())) {
            recipients.removeDevice(delivery.target());
        }
    }

    private void email(Delivery delivery) {
        EmailSender sender = emailSender.getIfAvailable();
        if (sender == null) {
            return;
        }
        String link = delivery.link() == null ? null : webLink(delivery.link());
        sender.send(delivery.target(), delivery.targetName(), delivery.subject(),
                EmailTemplate.text(delivery.text(), link, "Open Learnify"),
                EmailTemplate.html(delivery.subject(), delivery.text(), link, "Open Learnify"));
    }

    private String webLink(String route) {
        String base = properties.getAppUrl();
        return (base.endsWith("/") ? base.substring(0, base.length() - 1) : base) + route;
    }
}
