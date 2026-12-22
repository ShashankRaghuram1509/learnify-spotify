package com.learnify.common.security;

import java.util.ArrayList;
import java.util.List;
import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;

@Getter
@Setter
@ConfigurationProperties(prefix = "learnify.security")
public class LearnifySecurityProperties {

    /** JWKS endpoint of user-service, used to verify access tokens. Not set in user-service itself. */
    private String jwkSetUri;

    /** Expected "iss" claim of access tokens. */
    private String issuer = "learnify";

    /**
     * Paths that do not need a token, as "METHOD /pattern" or "/pattern", for example "GET /api/courses/**".
     */
    private List<String> publicPaths = new ArrayList<>();
}
