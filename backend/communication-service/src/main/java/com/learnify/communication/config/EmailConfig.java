package com.learnify.communication.config;

import com.learnify.communication.delivery.EmailSender;
import com.learnify.communication.delivery.SesEmailSender;
import com.learnify.communication.delivery.SmtpEmailSender;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.mail.javamail.JavaMailSender;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.sesv2.SesV2Client;

@Configuration
public class EmailConfig {

    @Bean
    @ConditionalOnProperty(prefix = "learnify.communication.email", name = "provider", havingValue = "smtp")
    EmailSender smtpEmailSender(JavaMailSender mailSender, CommunicationProperties properties) {
        return new SmtpEmailSender(mailSender, properties.getEmail().getFrom());
    }

    @Bean(destroyMethod = "close")
    @ConditionalOnProperty(prefix = "learnify.communication.email", name = "provider", havingValue = "ses")
    SesV2Client sesClient(CommunicationProperties properties) {
        return SesV2Client.builder().region(Region.of(properties.getEmail().getRegion())).build();
    }

    @Bean
    @ConditionalOnProperty(prefix = "learnify.communication.email", name = "provider", havingValue = "ses")
    EmailSender sesEmailSender(SesV2Client ses, CommunicationProperties properties) {
        return new SesEmailSender(ses, properties.getEmail().getFrom());
    }
}
