package com.learnify.gateway;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * Single public entry point for the mobile and web apps. Routes /api/** to the services (see application.yml).
 * Authentication is enforced by each service, which verifies the access token itself.
 */
@SpringBootApplication
public class GatewayApplication {

    public static void main(String[] args) {
        SpringApplication.run(GatewayApplication.class, args);
    }
}
