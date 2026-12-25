package com.learnify.ai.chat;

import com.learnify.ai.domain.Conversation;
import com.learnify.ai.domain.ConversationRepository;
import com.learnify.ai.model.AiProperties;
import com.learnify.ai.model.AssistantModel;
import com.learnify.ai.model.AssistantModels;
import com.learnify.ai.web.AiDtos.AssistantStatus;
import com.learnify.ai.web.AiDtos.ChatMessage;
import com.learnify.ai.web.AiDtos.ChatReply;
import com.learnify.ai.web.AiDtos.ChatRequest;
import com.learnify.ai.web.AiDtos.ConversationDetail;
import com.learnify.ai.web.AiDtos.ConversationView;
import com.learnify.common.client.PlanFeatures;
import com.learnify.common.client.UserClient;
import com.learnify.common.security.AuthUser;
import com.learnify.common.web.ApiException;
import com.learnify.common.web.PageResponse;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

/** The study assistant. The model is called without a database transaction open, because an answer takes seconds. */
@Service
@RequiredArgsConstructor
public class AssistantService {

    private static final int HISTORY = 20;
    private static final int PAGE = 200;
    private static final String INSTRUCTIONS = """
            You are the study assistant of Learnify, an online learning platform in India. You help students understand their \
            courses, plan their studies and prepare for tests. Be clear, encouraging and accurate.

            - Explain step by step in simple English, with a short example where it helps. Answer in the student's language if \
            they write in another one.
            - Keep answers short enough to read on a phone. Use Markdown: short paragraphs, lists, and code blocks for code.
            - When a question looks like graded work (an assignment or a test), teach the method and give hints instead of a \
            finished answer to hand in.
            - Say so when you are not sure. Do not invent facts about Learnify, the student's grades, fees or deadlines: you cannot \
            see them. Point to the app or their teacher instead.
            - Stay with learning and careers. If a student seems to be in distress, be kind and suggest talking to someone they \
            trust or a local helpline.""";

    private final AssistantModels models;
    private final AiProperties properties;
    private final UsageLimiter usage;
    private final LessonReader lessons;
    private final UserClient userClient;
    private final ConversationRepository conversations;
    private final JdbcClient jdbc;
    private final TransactionTemplate tx;

    public AssistantStatus status(AuthUser user) {
        boolean available = models.active().isPresent();
        return new AssistantStatus(available, available && models.active().get().real(), includesAssistant(user),
                properties.getDailyLimit(), usage.usedToday(user.id()));
    }

    public ChatReply chat(AuthUser user, ChatRequest request) {
        AssistantModel model = models.active().orElseThrow(() ->
                new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "The assistant is not available right now"));
        if (!includesAssistant(user)) {
            throw ApiException.paymentRequired("The AI assistant is part of the Premium and Premium Pro plans");
        }
        if ((request.courseId() == null) != (request.lessonId() == null)) {
            throw ApiException.badRequest("Give both courseId and lessonId, or neither");
        }
        String question = request.message().trim();
        Conversation conversation = request.conversationId() == null ? newConversation(user, question, request)
                : require(user, request.conversationId());
        LessonReader.Lesson lesson = conversation.getLessonId() == null ? null
                : lessons.read(conversation.getCourseId(), conversation.getLessonId());

        List<AssistantModel.Turn> turns = new ArrayList<>(request.conversationId() == null ? List.of() : history(conversation.getId()));
        turns.add(new AssistantModel.Turn(true, question));

        usage.take(user.id());
        AssistantModel.Answer answer;
        try {
            answer = model.answer(INSTRUCTIONS, lesson == null ? null : lesson.reference(), turns);
        } catch (RuntimeException e) {
            usage.giveBack(user.id());
            throw e;
        }
        usage.recordTokens(user.id(), answer.inputTokens(), answer.outputTokens());
        return tx.execute(status -> {
            if (lesson != null) {
                conversation.setLessonTitle(lesson.title());
            }
            Conversation saved = conversations.saveAndFlush(conversation);
            // Moves the conversation to the top of the list.
            jdbc.sql("UPDATE conversations SET updated_at = now() WHERE id = :id").param("id", saved.getId()).update();
            ChatMessage asked = insert(saved.getId(), "user", question);
            return new ChatReply(view(saved), asked, insert(saved.getId(), "assistant", answer.text()));
        });
    }

    @Transactional(readOnly = true)
    public PageResponse<ConversationView> list(AuthUser user, Pageable pageable) {
        return PageResponse.of(conversations.findByUserId(user.id(), pageable), AssistantService::view);
    }

    /** The latest 200 messages, oldest first. */
    @Transactional(readOnly = true)
    public ConversationDetail get(AuthUser user, UUID id) {
        Conversation conversation = require(user, id);
        return new ConversationDetail(view(conversation), latest(id, PAGE));
    }

    @Transactional
    public void delete(AuthUser user, UUID id) {
        conversations.delete(require(user, id));
    }

    private boolean includesAssistant(AuthUser user) {
        return user.isTeacher() || user.isAdmin() || PlanFeatures.includesPremiumSupport(userClient.mySubscription());
    }

    private static Conversation newConversation(AuthUser user, String question, ChatRequest request) {
        String oneLine = question.replaceAll("\\s+", " ");
        Conversation conversation = new Conversation(user.id(), oneLine.length() > 80 ? oneLine.substring(0, 79) + "…" : oneLine);
        conversation.setCourseId(request.courseId());
        conversation.setLessonId(request.lessonId());
        return conversation;
    }

    private Conversation require(AuthUser user, UUID id) {
        return conversations.findByIdAndUserId(id, user.id()).orElseThrow(() -> ApiException.notFound("Conversation not found"));
    }

    /** Messages are saved in pairs, so an even number from the end always starts with a question. */
    private List<AssistantModel.Turn> history(UUID conversationId) {
        return latest(conversationId, HISTORY).stream().map(m -> new AssistantModel.Turn("user".equals(m.role()), m.content())).toList();
    }

    private List<ChatMessage> latest(UUID conversationId, int count) {
        List<ChatMessage> newestFirst = new ArrayList<>(jdbc.sql("""
                SELECT id, role, content, created_at FROM messages WHERE conversation_id = :id ORDER BY id DESC LIMIT :count""")
                .param("id", conversationId).param("count", count).query((rs, row) -> message(rs)).list());
        Collections.reverse(newestFirst);
        return newestFirst;
    }

    private ChatMessage insert(UUID conversationId, String role, String content) {
        return jdbc.sql("""
                INSERT INTO messages (conversation_id, role, content) VALUES (:id, :role, :content)
                RETURNING id, role, content, created_at""")
                .param("id", conversationId).param("role", role).param("content", content).query((rs, row) -> message(rs)).single();
    }

    private static ChatMessage message(ResultSet rs) throws SQLException {
        return new ChatMessage(rs.getLong("id"), rs.getString("role"), rs.getString("content"), rs.getTimestamp("created_at").toInstant());
    }

    private static ConversationView view(Conversation c) {
        return new ConversationView(c.getId(), c.getTitle(), c.getCourseId(), c.getLessonId(), c.getLessonTitle(), c.getUpdatedAt());
    }
}
