package com.learnify.communication.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;

@Getter
@Setter
@ConfigurationProperties(prefix = "learnify.communication")
public class CommunicationProperties {

    private Email email = new Email();
    private Push push = new Push();
    /** Address of the web app, for links in emails. */
    private String appUrl = "http://localhost:19006";
    /** Contact-form messages are forwarded here when set. */
    private String supportEmail;
    private String meetingBaseUrl = "https://meet.jit.si";

    @Getter
    @Setter
    public static class Email {
        /** smtp, ses or none. */
        private String provider = "none";
        private String from = "Learnify <no-reply@learnify.test>";
        private String region = "ap-south-1";
    }

    @Getter
    @Setter
    public static class Push {
        private boolean enabled;
        private String url = "https://exp.host/--/api/v2/push/send";
    }
}
