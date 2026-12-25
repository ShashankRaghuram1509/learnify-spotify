package com.learnify.common.client;

import java.time.Duration;
import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Base URLs of the other services. Locally these are Docker Compose host names; on AWS ECS they are
 * Service Connect names such as http://course-service:8082.
 */
@Getter
@Setter
@ConfigurationProperties(prefix = "learnify.services")
public class ServiceUrlsProperties {

    private String userUrl;
    private String courseUrl;
    private String enrollmentUrl;
    private String paymentUrl;
    private Duration connectTimeout = Duration.ofSeconds(3);
    private Duration readTimeout = Duration.ofSeconds(10);
}
