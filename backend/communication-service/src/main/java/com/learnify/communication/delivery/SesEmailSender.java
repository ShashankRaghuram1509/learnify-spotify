package com.learnify.communication.delivery;

import lombok.RequiredArgsConstructor;
import software.amazon.awssdk.services.sesv2.SesV2Client;

/** Amazon SES. The task role needs ses:SendEmail and the from address must be a verified identity. */
@RequiredArgsConstructor
public class SesEmailSender implements EmailSender {

    private final SesV2Client ses;
    private final String from;

    @Override
    public void send(String to, String toName, String subject, String text, String html) {
        ses.sendEmail(request -> request
                .fromEmailAddress(from)
                .destination(d -> d.toAddresses(to))
                .content(c -> c.simple(m -> m
                        .subject(s -> s.data(subject).charset("UTF-8"))
                        .body(b -> b.text(t -> t.data(text).charset("UTF-8")).html(h -> h.data(html).charset("UTF-8"))))));
    }
}
