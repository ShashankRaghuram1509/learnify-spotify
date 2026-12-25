package com.learnify.user.config;

import com.nimbusds.jose.jwk.RSAKey;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.KeyPair;
import java.security.interfaces.RSAPublicKey;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.security.oauth2.jose.jws.SignatureAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.JwtValidationException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JwtKeyConfigTest {

    private final JwtKeyConfig config = new JwtKeyConfig();

    @Test
    void pemRoundTripKeepsTheKey() {
        KeyPair original = JwtKeyConfig.generate();
        KeyPair loaded = JwtKeyConfig.fromPem(JwtKeyConfig.toPem(original.getPrivate()));
        assertThat(((RSAPublicKey) loaded.getPublic()).getModulus())
                .isEqualTo(((RSAPublicKey) original.getPublic()).getModulus());
    }

    @Test
    void pemWithEscapedNewlinesFromEnvironmentVariablesIsAccepted() {
        KeyPair original = JwtKeyConfig.generate();
        String escaped = JwtKeyConfig.toPem(original.getPrivate()).replace("\n", "\\n");
        assertThat(JwtKeyConfig.fromPem(escaped).getPublic()).isEqualTo(original.getPublic());
    }

    @Test
    void keyFileIsCreatedOnceAndReused(@TempDir Path dir) {
        JwtProperties properties = new JwtProperties();
        properties.setKeyFile(dir.resolve("keys/jwt.pem").toString());

        KeyPair first = JwtKeyConfig.loadOrCreateKeyPair(properties);
        KeyPair second = JwtKeyConfig.loadOrCreateKeyPair(properties);

        assertThat(Files.exists(dir.resolve("keys/jwt.pem"))).isTrue();
        assertThat(second.getPublic()).isEqualTo(first.getPublic());
    }

    @Test
    void issuedTokenVerifiesAndCarriesRoles() throws Exception {
        JwtProperties properties = new JwtProperties();
        RSAKey key = config.jwtSigningKey(properties);
        JwtEncoder encoder = config.jwtEncoder(key);
        JwtDecoder decoder = config.jwtDecoder(key, properties);

        String token = encode(encoder, key, "learnify");
        Jwt jwt = decoder.decode(token);

        assertThat(jwt.getSubject()).isEqualTo("user-1");
        assertThat(jwt.getClaimAsStringList("roles")).containsExactly("student");
        assertThat(jwt.getHeaders()).containsEntry("kid", key.getKeyID());
    }

    @Test
    void tokenFromAnotherIssuerIsRejected() throws Exception {
        JwtProperties properties = new JwtProperties();
        RSAKey key = config.jwtSigningKey(properties);
        String token = encode(config.jwtEncoder(key), key, "someone-else");

        assertThatThrownBy(() -> config.jwtDecoder(key, properties).decode(token))
                .isInstanceOf(JwtValidationException.class);
    }

    private static String encode(JwtEncoder encoder, RSAKey key, String issuer) {
        Instant now = Instant.now();
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer(issuer)
                .subject("user-1")
                .issuedAt(now)
                .expiresAt(now.plusSeconds(60))
                .claim("roles", List.of("student"))
                .build();
        JwsHeader header = JwsHeader.with(SignatureAlgorithm.RS256).keyId(key.getKeyID()).build();
        return encoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
    }
}
