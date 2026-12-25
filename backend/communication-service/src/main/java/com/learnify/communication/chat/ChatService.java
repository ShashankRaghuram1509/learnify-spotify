package com.learnify.communication.chat;

import com.learnify.common.client.PlanFeatures;
import com.learnify.common.client.UserClient;
import com.learnify.common.security.AuthUser;
import com.learnify.common.web.ApiException;
import com.learnify.communication.chat.ChatDtos.ContactView;
import com.learnify.communication.chat.ChatDtos.ConversationView;
import com.learnify.communication.chat.ChatDtos.MessagePage;
import com.learnify.communication.chat.ChatDtos.MessageView;
import com.learnify.communication.chat.ChatDtos.SendMessageRequest;
import com.learnify.communication.domain.ChatMessage;
import com.learnify.communication.domain.ChatMessageRepository;
import com.learnify.communication.domain.Conversation;
import com.learnify.communication.domain.ConversationRepository;
import com.learnify.communication.notify.Notifier;
import com.learnify.communication.realtime.RealtimeBroadcaster;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * One-to-one chat between a student and a teacher of one of their courses. Starting a chat is part of the Premium
 * plans; a teacher can always write to their students, and a student can always answer.
 */
@Service
@RequiredArgsConstructor
public class ChatService {

    private static final int PAGE = 50;

    private final ConversationRepository conversations;
    private final ChatMessageRepository messages;
    private final CoursePeople people;
    private final UserClient userClient;
    private final Notifier notifier;
    private final RealtimeBroadcaster realtime;
    private final TransactionTemplate transactions;

    /** People the caller shares a course with. */
    public List<ContactView> contacts(AuthUser user) {
        Map<UUID, UUID> existing = new HashMap<>();
        conversations.findActive(user.id(), Limit.of(500)).forEach(c -> existing.put(c.otherParticipant(user.id()), c.getId()));
        return people.contactsOf(user).stream()
                .map(p -> new ContactView(p.userId(), p.name(), p.courses(), existing.get(p.userId())))
                .toList();
    }

    public List<ConversationView> list(AuthUser user) {
        List<Conversation> active = conversations.findActive(user.id(), Limit.of(200));
        if (active.isEmpty()) {
            return List.of();
        }
        Map<UUID, Long> unread = conversations.unreadCounts(user.id()).stream()
                .collect(Collectors.toMap(ConversationRepository.UnreadCount::getConversationId, ConversationRepository.UnreadCount::getUnread));
        boolean premium = needsPlan(user, active) && hasChatPlan();
        return active.stream().map(c -> view(user, c, unread.getOrDefault(c.getId(), 0L), premium)).toList();
    }

    public ConversationView open(AuthUser user, UUID otherId) {
        CoursePeople.Person other = people.contactsOf(user).stream().filter(p -> p.userId().equals(otherId)).findFirst()
                .orElseThrow(() -> ApiException.forbidden("You can only write to people you share a course with"));
        boolean asTeacher = other.student();
        UUID studentId = asTeacher ? otherId : user.id();
        UUID teacherId = asTeacher ? user.id() : otherId;
        transactions.executeWithoutResult(tx -> conversations.insertIfAbsent(UUID.randomUUID(), studentId,
                asTeacher ? other.name() : user.displayName(), teacherId, asTeacher ? user.displayName() : other.name()));
        return get(user, conversations.findByStudentIdAndTeacherId(studentId, teacherId).orElseThrow().getId());
    }

    public ConversationView get(AuthUser user, UUID conversationId) {
        Conversation conversation = require(user, conversationId);
        long unread = conversations.unreadCounts(user.id()).stream()
                .filter(c -> c.getConversationId().equals(conversationId)).mapToLong(ConversationRepository.UnreadCount::getUnread).sum();
        return view(user, conversation, unread, needsPlan(user, List.of(conversation)) && hasChatPlan());
    }

    public MessagePage messages(AuthUser user, UUID conversationId, Instant before) {
        require(user, conversationId);
        List<ChatMessage> found = before == null
                ? messages.latest(conversationId, Limit.of(PAGE + 1))
                : messages.before(conversationId, before, Limit.of(PAGE + 1));
        boolean hasMore = found.size() > PAGE;
        return new MessagePage(found.stream().limit(PAGE).map(m -> view(user, m)).toList(), hasMore);
    }

    public MessageView send(AuthUser user, UUID conversationId, SendMessageRequest request) {
        Conversation current = require(user, conversationId);
        if (needsPlan(user, List.of(current)) && !hasChatPlan()) {
            throw ApiException.paymentRequired("Chat with instructors is part of the Premium plan");
        }
        return transactions.execute(tx -> store(user, conversationId, request));
    }

    public void markRead(AuthUser user, UUID conversationId) {
        transactions.executeWithoutResult(tx -> {
            Conversation conversation = conversations.findForUpdate(conversationId)
                    .filter(c -> c.hasParticipant(user.id()))
                    .orElseThrow(() -> ApiException.notFound("Conversation not found"));
            Instant readAt = conversation.readAt(user.id());
            if (conversation.getLastMessageAt() != null && (readAt == null || readAt.isBefore(conversation.getLastMessageAt()))) {
                conversation.markRead(user.id(), Instant.now());
                realtime.signal(Set.of(user.id()), "message", conversationId);
            }
        });
    }

    private MessageView store(AuthUser user, UUID conversationId, SendMessageRequest request) {
        // The row lock orders concurrent sends, so a retry finds the message its first try stored.
        Conversation conversation = conversations.findForUpdate(conversationId).orElseThrow();
        if (request.clientId() != null) {
            Optional<ChatMessage> already = messages.findByConversationIdAndClientId(conversationId, request.clientId());
            if (already.isPresent()) {
                return view(user, already.get());
            }
        }
        String body = request.body().strip();
        ChatMessage message = messages.saveAndFlush(new ChatMessage(conversationId, user.id(), body, request.clientId()));
        String preview = body.replaceAll("\\s+", " ");
        preview = preview.length() > 160 ? preview.substring(0, 159) + "…" : preview;
        conversation.setLastMessageAt(message.getCreatedAt());
        conversation.setLastMessagePreview(preview);
        conversation.setLastSenderId(user.id());
        conversation.markRead(user.id(), message.getCreatedAt());
        if (conversation.getTeacherId().equals(user.id())) {
            conversation.setTeacherWrote(true);
        }
        UUID receiver = conversation.otherParticipant(user.id());
        notifier.pushOnly(receiver, user.displayName(), preview, "/chat/" + conversationId);
        realtime.signal(Set.of(user.id(), receiver), "message", conversationId);
        return view(user, message);
    }

    private Conversation require(AuthUser user, UUID conversationId) {
        return conversations.findById(conversationId).filter(c -> c.hasParticipant(user.id()))
                .orElseThrow(() -> ApiException.notFound("Conversation not found"));
    }

    private static boolean needsPlan(AuthUser user, List<Conversation> list) {
        return list.stream().anyMatch(c -> c.getStudentId().equals(user.id()) && !c.isTeacherWrote());
    }

    private boolean hasChatPlan() {
        return PlanFeatures.includesPremiumSupport(userClient.mySubscription());
    }

    private static ConversationView view(AuthUser user, Conversation c, long unread, boolean premium) {
        boolean canSend = c.getTeacherId().equals(user.id()) || c.isTeacherWrote() || premium;
        return new ConversationView(c.getId(), c.otherParticipant(user.id()), c.otherName(user.id()), c.getLastMessagePreview(),
                user.id().equals(c.getLastSenderId()), c.getLastMessageAt(), unread, canSend);
    }

    private static MessageView view(AuthUser user, ChatMessage m) {
        return new MessageView(m.getId(), m.getConversationId(), m.getSenderId(), m.getSenderId().equals(user.id()),
                m.getBody(), m.getCreatedAt(), m.getClientId());
    }
}
