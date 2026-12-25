package com.learnify.user.auth;

import com.learnify.common.web.ApiException;
import com.learnify.user.config.JwtKeyConfig;
import com.learnify.user.config.JwtProperties;
import com.learnify.user.domain.RefreshToken;
import com.learnify.user.domain.RefreshTokenRepository;
import com.learnify.user.domain.User;
import com.learnify.user.domain.UserRepository;
import com.nimbusds.jose.jwk.RSAKey;
import java.time.Instant;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class TokenServiceTest {

    private final RefreshTokenRepository refreshTokens = mock(RefreshTokenRepository.class);
    private final UserRepository users = mock(UserRepository.class);
    private TokenService tokenService;
    private User user;

    @BeforeEach
    void setUp() {
        JwtProperties properties = new JwtProperties();
        JwtKeyConfig config = new JwtKeyConfig();
        RSAKey key = config.jwtSigningKey(properties);
        tokenService = new TokenService(config.jwtEncoder(key), key, properties, refreshTokens, users);
        user = new User("student@learnify.test", "hash", "Student", Set.of("student"));
        when(refreshTokens.save(any(RefreshToken.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(refreshTokens.findOwner(any())).thenReturn(Optional.of(user.getId()));
        when(users.findForUpdate(user.getId())).thenReturn(Optional.of(user));
    }

    @Test
    void issueStoresOnlyTheHashOfTheRefreshToken() {
        AuthDtos.IssuedTokens tokens = tokenService.issue(user);

        ArgumentCaptor<RefreshToken> saved = ArgumentCaptor.forClass(RefreshToken.class);
        verify(refreshTokens).save(saved.capture());
        assertThat(saved.getValue().getTokenHash()).isEqualTo(TokenService.sha256(tokens.refreshToken()));
        assertThat(saved.getValue().getTokenHash()).isNotEqualTo(tokens.refreshToken());
        assertThat(tokens.accessToken()).isNotBlank();
        assertThat(tokens.expiresIn()).isEqualTo(900);
    }

    @Test
    void rotateRevokesTheOldTokenAndIssuesANewPair() {
        RefreshToken stored = new RefreshToken(user.getId(), TokenService.sha256("raw"), Instant.now().plusSeconds(3600));
        when(refreshTokens.findByTokenHash(TokenService.sha256("raw"))).thenReturn(Optional.of(stored));

        TokenService.RotationResult result = tokenService.rotate("raw");

        assertThat(stored.isRevoked()).isTrue();
        assertThat(result.user()).isSameAs(user);
        assertThat(result.tokens().refreshToken()).isNotEqualTo("raw");
    }

    @Test
    void aTokenReplacedAMomentAgoStillWorksForARetry() {
        RefreshToken stored = new RefreshToken(user.getId(), TokenService.sha256("raw"), Instant.now().plusSeconds(3600));
        when(refreshTokens.findByTokenHash(TokenService.sha256("raw"))).thenReturn(Optional.of(stored));
        tokenService.rotate("raw");

        assertThat(tokenService.rotate("raw").tokens().refreshToken()).isNotBlank();
        verify(refreshTokens, never()).revokeAllForUser(any(), any());
    }

    @Test
    void reusingARevokedTokenRevokesEveryTokenOfTheUser() {
        RefreshToken stored = new RefreshToken(user.getId(), TokenService.sha256("raw"), Instant.now().plusSeconds(3600));
        stored.revoke(Instant.now());
        when(refreshTokens.findByTokenHash(TokenService.sha256("raw"))).thenReturn(Optional.of(stored));

        assertThatThrownBy(() -> tokenService.rotate("raw")).isInstanceOf(ApiException.class);
        verify(refreshTokens).revokeAllForUser(eq(user.getId()), any(Instant.class));
    }

    @Test
    void expiredTokenIsRejectedWithoutIssuingANewOne() {
        RefreshToken stored = new RefreshToken(user.getId(), TokenService.sha256("raw"), Instant.now().minusSeconds(1));
        when(refreshTokens.findByTokenHash(TokenService.sha256("raw"))).thenReturn(Optional.of(stored));

        assertThatThrownBy(() -> tokenService.rotate("raw")).isInstanceOf(ApiException.class);
        verify(refreshTokens, never()).save(any(RefreshToken.class));
    }
}
