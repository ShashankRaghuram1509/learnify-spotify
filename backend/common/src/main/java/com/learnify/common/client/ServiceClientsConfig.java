package com.learnify.common.client;

import java.net.http.HttpClient;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

/**
 * Creates a client for each service whose URL is configured.
 */
@Configuration
@EnableConfigurationProperties(ServiceUrlsProperties.class)
public class ServiceClientsConfig {

    @Bean
    @ConditionalOnProperty(prefix = "learnify.services", name = "course-url")
    CourseClient courseClient(RestClient.Builder builder, ServiceUrlsProperties urls) {
        return new CourseClient(restClient(builder, urls, urls.getCourseUrl()));
    }

    @Bean
    @ConditionalOnProperty(prefix = "learnify.services", name = "enrollment-url")
    EnrollmentClient enrollmentClient(RestClient.Builder builder, ServiceUrlsProperties urls) {
        return new EnrollmentClient(restClient(builder, urls, urls.getEnrollmentUrl()));
    }

    @Bean
    @ConditionalOnProperty(prefix = "learnify.services", name = "user-url")
    UserClient userClient(RestClient.Builder builder, ServiceUrlsProperties urls) {
        return new UserClient(restClient(builder, urls, urls.getUserUrl()));
    }

    @Bean
    @ConditionalOnProperty(prefix = "learnify.services", name = "payment-url")
    PaymentClient paymentClient(RestClient.Builder builder, ServiceUrlsProperties urls) {
        return new PaymentClient(restClient(builder, urls, urls.getPaymentUrl()));
    }

    private static RestClient restClient(RestClient.Builder builder, ServiceUrlsProperties urls, String baseUrl) {
        HttpClient httpClient = HttpClient.newBuilder()
                .version(HttpClient.Version.HTTP_1_1)
                .connectTimeout(urls.getConnectTimeout())
                .build();
        JdkClientHttpRequestFactory requestFactory = new JdkClientHttpRequestFactory(httpClient);
        requestFactory.setReadTimeout(urls.getReadTimeout());
        return builder.clone()
                .baseUrl(baseUrl)
                .requestFactory(requestFactory)
                .requestInterceptor(new BearerTokenRelayInterceptor())
                .build();
    }
}
