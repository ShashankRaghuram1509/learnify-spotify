package com.learnify.user.config;

import java.time.Duration;
import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;

@Getter
@Setter
@ConfigurationProperties(prefix = "learnify.jwt")
public class JwtProperties {

    private String issuer = "learnify";

    private Duration accessTokenTtl = Duration.ofMinutes(15);

    private Duration refreshTokenTtl = Duration.ofDays(30);

    /** RSA private key (PKCS#8 PEM). On AWS this comes from Secrets Manager. Takes precedence over keyFile. */
    private String privateKeyPem;

    /** Path of a PEM file to load, created on first start if missing (handy for local Docker volumes). */
    private String keyFile;
}
