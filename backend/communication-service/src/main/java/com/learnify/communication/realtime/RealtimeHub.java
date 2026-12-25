package com.learnify.communication.realtime;

import java.io.IOException;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.ConcurrentWebSocketSessionDecorator;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * WebSocket connections of signed-in users on this instance. The first message must be
 * {@code {"type":"auth","token":"<access token>"}}. The connection closes when that token expires, and the app
 * reconnects with a new one.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class RealtimeHub extends TextWebSocketHandler {

    private static final Duration AUTH_TIMEOUT = Duration.ofSeconds(10);
    private static final int MAX_SOCKETS_PER_USER = 10;
    static final CloseStatus UNAUTHORIZED = new CloseStatus(4401, "Sign in again");

    private final JwtDecoder jwtDecoder;
    private final JsonMapper jsonMapper;
    private final Map<String, Client> clients = new ConcurrentHashMap<>();
    private final Map<UUID, Set<Client>> byUser = new ConcurrentHashMap<>();

    @Override
    public void afterConnectionEstablished(WebSocketSession session) {
        session.setTextMessageSizeLimit(8 * 1024);
        clients.put(session.getId(), new Client(new ConcurrentWebSocketSessionDecorator(session, 5_000, 64 * 1024)));
    }

    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage message) throws IOException {
        Client client = clients.get(session.getId());
        if (client == null || client.userId != null) {
            return;
        }
        try {
            JsonNode json = jsonMapper.readTree(message.getPayload());
            Jwt jwt = jwtDecoder.decode(json.path("token").asString(""));
            UUID userId = UUID.fromString(jwt.getSubject());
            Set<Client> own = byUser.computeIfAbsent(userId, id -> ConcurrentHashMap.newKeySet());
            if (own.size() >= MAX_SOCKETS_PER_USER) {
                session.close(CloseStatus.POLICY_VIOLATION);
                return;
            }
            client.expiresAt = jwt.getExpiresAt();
            client.userId = userId;
            own.add(client);
            client.session.sendMessage(new TextMessage("{\"type\":\"ready\"}"));
        } catch (JwtException | JacksonException | IllegalArgumentException e) {
            session.close(UNAUTHORIZED);
        }
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        remove(clients.get(session.getId()));
    }

    @RabbitListener(queues = "#{realtimeQueue.name}")
    public void onSignal(RealtimeSignal signal) {
        String payload = jsonMapper.writeValueAsString(signal.refId() == null
                ? Map.of("type", signal.type())
                : Map.of("type", signal.type(), "id", signal.refId()));
        for (UUID userId : signal.userIds()) {
            byUser.getOrDefault(userId, Set.of()).forEach(client -> send(client, payload));
        }
    }

    /** Keeps connections alive through load balancers, and closes the ones that never signed in or have expired. */
    @Scheduled(fixedDelay = 25_000)
    public void sweep() {
        Instant now = Instant.now();
        for (Client client : List.copyOf(clients.values())) {
            boolean silent = client.userId == null && client.openedAt.plus(AUTH_TIMEOUT).isBefore(now);
            boolean expired = client.expiresAt != null && client.expiresAt.isBefore(now);
            if (silent || expired) {
                close(client, UNAUTHORIZED);
            } else {
                send(client, "{\"type\":\"ping\"}");
            }
        }
    }

    private void send(Client client, String payload) {
        try {
            client.session.sendMessage(new TextMessage(payload));
        } catch (IOException | RuntimeException e) {
            log.debug("Dropping a broken socket: {}", e.getMessage());
            close(client, CloseStatus.SERVER_ERROR);
        }
    }

    private void close(Client client, CloseStatus status) {
        remove(client);
        try {
            client.session.close(status);
        } catch (IOException | RuntimeException e) {
            log.debug("Socket was already closed: {}", e.getMessage());
        }
    }

    private void remove(Client client) {
        if (client == null) {
            return;
        }
        clients.remove(client.session.getId());
        if (client.userId != null) {
            byUser.computeIfPresent(client.userId, (id, own) -> {
                own.remove(client);
                return own.isEmpty() ? null : own;
            });
        }
    }

    private static final class Client {
        private final WebSocketSession session;
        private final Instant openedAt = Instant.now();
        private volatile UUID userId;
        private volatile Instant expiresAt;

        private Client(WebSocketSession session) {
            this.session = session;
        }
    }
}
