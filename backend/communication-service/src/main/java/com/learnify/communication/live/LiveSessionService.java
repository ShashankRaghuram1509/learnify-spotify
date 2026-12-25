package com.learnify.communication.live;

import com.learnify.common.client.EnrollmentClient;
import com.learnify.common.client.PlanFeatures;
import com.learnify.common.client.TeachingStudent;
import com.learnify.common.client.UserClient;
import com.learnify.common.security.AuthUser;
import com.learnify.common.web.ApiException;
import com.learnify.communication.chat.CoursePeople;
import com.learnify.communication.config.CommunicationProperties;
import com.learnify.communication.domain.LiveSession;
import com.learnify.communication.domain.LiveSessionRepository;
import com.learnify.communication.live.LiveDtos.CallRequest;
import com.learnify.communication.live.LiveDtos.ConfirmRequest;
import com.learnify.communication.live.LiveDtos.ScheduleRequest;
import com.learnify.communication.live.LiveDtos.SessionView;
import com.learnify.communication.notify.Notifier;
import com.learnify.communication.realtime.RealtimeBroadcaster;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Limit;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

@Slf4j
@Service
@RequiredArgsConstructor
public class LiveSessionService {

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final Duration REMIND_BEFORE = Duration.ofMinutes(10);
    private static final DateTimeFormatter WHEN = DateTimeFormatter.ofPattern("EEE d MMM, h:mm a", Locale.ENGLISH)
            .withZone(ZoneId.of("Asia/Kolkata"));

    private final LiveSessionRepository sessions;
    private final EnrollmentClient enrollmentClient;
    private final CoursePeople people;
    private final UserClient userClient;
    private final Notifier notifier;
    private final RealtimeBroadcaster realtime;
    private final CommunicationProperties properties;
    private final TransactionTemplate transactions;

    public List<SessionView> list(AuthUser user, boolean past) {
        return (past ? sessions.findPast(user.id(), Limit.of(50)) : sessions.findOpen(user.id(), Limit.of(100)))
                .stream().map(LiveSessionService::view).toList();
    }

    public SessionView get(AuthUser user, UUID id) {
        return sessions.findById(id).filter(s -> isParticipant(user, s)).map(LiveSessionService::view)
                .orElseThrow(() -> ApiException.notFound("Session not found"));
    }

    public SessionView schedule(AuthUser user, ScheduleRequest request) {
        TeachingStudent student = enrollmentClient.teachingStudents().stream()
                .filter(s -> s.studentId().equals(request.studentId())).findFirst()
                .orElseThrow(() -> ApiException.forbidden("This student is not enrolled in your courses"));
        String courseTitle = null;
        if (request.courseId() != null) {
            courseTitle = student.courses().stream().filter(c -> c.courseId().equals(request.courseId())).findFirst()
                    .orElseThrow(() -> ApiException.badRequest("The student is not enrolled in this course")).courseTitle();
        }
        LiveSession session = new LiveSession();
        session.setTeacherId(user.id());
        session.setTeacherName(user.displayName());
        session.setStudentId(student.studentId());
        session.setStudentName(student.studentName());
        session.setCourseId(request.courseId());
        session.setCourseTitle(courseTitle);
        session.setTopic(request.topic().trim());
        session.setStartsAt(request.startsAt());
        session.setDurationMinutes(request.durationMinutes());
        session.setMeetingUrl(meetingUrl(request.meetingUrl(), null));
        return transactions.execute(tx -> {
            requireFree(session);
            LiveSession saved = sessions.save(session);
            tell(saved, saved.getStudentId(), "Video call scheduled",
                    saved.getTeacherName() + " scheduled \"" + saved.getTopic() + "\" for " + when(saved) + ".", true);
            return view(saved);
        });
    }

    public SessionView request(AuthUser user, CallRequest request) {
        CoursePeople.Person teacher = people.contactsOf(user).stream()
                .filter(p -> !p.student() && p.userId().equals(request.teacherId())).findFirst()
                .orElseThrow(() -> ApiException.forbidden("You can only ask teachers of your courses"));
        if (!PlanFeatures.includesPremiumSupport(userClient.mySubscription())) {
            throw ApiException.paymentRequired("Video calls with instructors are part of the Premium plan");
        }
        LiveSession session = new LiveSession();
        session.setTeacherId(teacher.userId());
        session.setTeacherName(teacher.name());
        session.setStudentId(user.id());
        session.setStudentName(user.displayName());
        session.setTopic(request.topic().trim());
        session.setStartsAt(request.startsAt());
        session.setDurationMinutes(30);
        session.setStatus(LiveSession.REQUESTED);
        return transactions.execute(tx -> {
            long waiting = sessions.findOpen(user.id(), Limit.of(100)).stream()
                    .filter(s -> LiveSession.REQUESTED.equals(s.getStatus()) && s.getTeacherId().equals(teacher.userId())).count();
            if (waiting >= 3) {
                throw ApiException.conflict("You already have 3 requests waiting for this teacher");
            }
            LiveSession saved = sessions.save(session);
            tell(saved, saved.getTeacherId(), "Video call requested",
                    saved.getStudentName() + " would like to talk about \"" + saved.getTopic() + "\" on " + when(saved) + ".", true);
            return view(saved);
        });
    }

    public SessionView confirm(AuthUser user, UUID id, ConfirmRequest request) {
        return transactions.execute(tx -> {
            LiveSession session = sessions.findForUpdate(id).filter(s -> s.getTeacherId().equals(user.id()))
                    .orElseThrow(() -> ApiException.notFound("Session not found"));
            if (!session.isOpen()) {
                throw ApiException.conflict("This session is already over");
            }
            boolean wasRequested = LiveSession.REQUESTED.equals(session.getStatus());
            boolean moved = !session.getStartsAt().equals(request.startsAt());
            session.setStartsAt(request.startsAt());
            session.setDurationMinutes(request.durationMinutes());
            session.setMeetingUrl(meetingUrl(request.meetingUrl(), session.getMeetingUrl()));
            session.setStatus(LiveSession.SCHEDULED);
            if (moved) {
                session.setRemindedAt(null);
            }
            requireFree(session);
            tell(session, session.getStudentId(), wasRequested ? "Video call confirmed" : "Video call updated",
                    "\"" + session.getTopic() + "\" with " + session.getTeacherName() + " is on " + when(session) + ".", true);
            return view(session);
        });
    }

    public SessionView cancel(AuthUser user, UUID id, String reason) {
        return transactions.execute(tx -> {
            LiveSession session = sessions.findForUpdate(id).filter(s -> isParticipant(user, s))
                    .orElseThrow(() -> ApiException.notFound("Session not found"));
            if (!session.isOpen()) {
                throw ApiException.conflict("This session is already over");
            }
            session.setStatus(LiveSession.CANCELLED);
            session.setCancelReason(reason == null || reason.isBlank() ? null : reason.trim());
            UUID other = session.getTeacherId().equals(user.id()) ? session.getStudentId() : session.getTeacherId();
            tell(session, other, "Video call cancelled",
                    user.displayName() + " cancelled \"" + session.getTopic() + "\" on " + when(session) + "."
                            + (session.getCancelReason() == null ? "" : "\n\nReason: " + session.getCancelReason()), true);
            return view(session);
        });
    }

    /** Reminds both people shortly before a call, and closes calls that are over. */
    @Scheduled(fixedDelay = 30_000, initialDelay = 15_000)
    public void tick() {
        transactions.executeWithoutResult(tx -> {
            Instant now = Instant.now();
            for (LiveSession session : sessions.findDueForReminder(now.plus(REMIND_BEFORE))) {
                session.setRemindedAt(now);
                if (session.endsAt().isAfter(now)) {
                    String body = "\"" + session.getTopic() + "\" starts at " + when(session) + ".";
                    tell(session, session.getStudentId(), "Your video call starts soon", body, false);
                    tell(session, session.getTeacherId(), "Your video call starts soon", body, false);
                }
            }
        });
        transactions.executeWithoutResult(tx -> sessions.closeFinished());
    }

    private void requireFree(LiveSession session) {
        if (sessions.countOverlapping(session.getId(), session.getTeacherId(), session.getStudentId(),
                session.getStartsAt(), session.endsAt()) > 0) {
            throw ApiException.conflict("You or the student already have a call at that time");
        }
    }

    private void tell(LiveSession session, UUID userId, String title, String body, boolean email) {
        notifier.notify(userId, "session", title, body, "/sessions", email);
        realtime.signal(Set.of(session.getStudentId(), session.getTeacherId()), "session", session.getId());
    }

    /** Uses the given link, else the one the session already has, else a new room with an unguessable name. */
    private String meetingUrl(String requested, String current) {
        if (requested != null && !requested.isBlank()) {
            String url = requested.trim();
            if (!url.toLowerCase(Locale.ROOT).startsWith("https://")) {
                throw ApiException.badRequest("The meeting link must start with https://");
            }
            return url;
        }
        if (current != null) {
            return current;
        }
        byte[] room = new byte[15];
        RANDOM.nextBytes(room);
        String base = properties.getMeetingBaseUrl();
        return (base.endsWith("/") ? base.substring(0, base.length() - 1) : base) + "/learnify-" + HexFormat.of().formatHex(room);
    }

    private static boolean isParticipant(AuthUser user, LiveSession session) {
        return user.id().equals(session.getStudentId()) || user.id().equals(session.getTeacherId());
    }

    private static String when(LiveSession session) {
        return WHEN.format(session.getStartsAt()) + " IST";
    }

    static SessionView view(LiveSession s) {
        return new SessionView(s.getId(), s.getTeacherId(), s.getTeacherName(), s.getStudentId(), s.getStudentName(),
                s.getCourseId(), s.getCourseTitle(), s.getTopic(), s.getStartsAt(), s.endsAt(), s.getDurationMinutes(),
                s.getMeetingUrl(), s.getStatus(), s.getCancelReason());
    }
}
