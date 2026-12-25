package com.learnify.placement.service;

import com.learnify.common.client.CertificateSummary;
import com.learnify.common.client.EnrollmentClient;
import com.learnify.common.events.Events;
import com.learnify.common.events.NotificationRequestedEvent;
import com.learnify.common.messaging.OutboxService;
import com.learnify.common.security.AuthUser;
import com.learnify.common.storage.PresignedUpload;
import com.learnify.common.storage.StorageService;
import com.learnify.common.web.ApiException;
import com.learnify.common.web.PageResponse;
import com.learnify.placement.domain.Application;
import com.learnify.placement.domain.ApplicationRepository;
import com.learnify.placement.domain.Job;
import com.learnify.placement.domain.Recommendation;
import com.learnify.placement.domain.RecommendationRepository;
import com.learnify.placement.web.PlacementDtos.ApplicationView;
import com.learnify.placement.web.PlacementDtos.ApplyRequest;
import com.learnify.placement.web.PlacementDtos.DownloadLink;
import com.learnify.placement.web.PlacementDtos.RecommendationRequest;
import com.learnify.placement.web.PlacementDtos.StatusRequest;
import com.learnify.placement.web.PlacementDtos.UploadRequest;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.data.domain.Limit;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional
public class ApplicationService {

    private static final long MAX_RESUME_BYTES = 10L * 1024 * 1024;
    private static final Set<String> RESUME_TYPES = Set.of("application/pdf", "application/msword",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    private static final int TEACHER_LIST_LIMIT = 300;

    private final ApplicationRepository applications;
    private final RecommendationRepository recommendations;
    private final JobService jobs;
    private final PlacementAccess access;
    private final EnrollmentClient enrollmentClient;
    private final OutboxService outbox;
    private final ObjectProvider<StorageService> storage;
    private final RecommendationLetter letter;
    private final TransactionTemplate tx;

    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public PresignedUpload resumeUpload(AuthUser user, UploadRequest request) {
        access.requireMember(user);
        if (!RESUME_TYPES.contains(request.contentType().toLowerCase(Locale.ROOT))) {
            throw ApiException.badRequest("A resume must be a PDF or Word file");
        }
        StorageService.requireSize(request.sizeBytes(), MAX_RESUME_BYTES);
        return storage().presignUpload(StorageService.buildKey(resumePrefix(user.id()), request.fileName()), request.contentType(),
                request.sizeBytes());
    }

    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public ApplicationView apply(AuthUser user, UUID jobId, ApplyRequest request) {
        if (!user.isStudent()) {
            throw ApiException.forbidden("Only students can apply");
        }
        access.requireMember(user);
        String link = PlacementViews.blankToNull(request.resumeLink());
        String key = PlacementViews.blankToNull(request.resumeKey());
        if (link == null && key == null) {
            throw ApiException.badRequest("Attach your resume or give a link to it");
        }
        if (key != null) {
            key = secureResume(user.id(), key);
        }
        String resumeKey = key;
        return tx.execute(status -> {
            Job job = jobs.require(jobId);
            if (!job.isOpen(LocalDate.now(PlacementViews.INDIA))) {
                throw ApiException.conflict("This opening no longer accepts applications");
            }
            Application application = applications.findId(jobId, user.id()).flatMap(applications::findForUpdate)
                    .orElseGet(() -> new Application(job, user.id()));
            if (application.getCreatedAt() != null && !Application.WITHDRAWN.equals(application.getStatus())) {
                throw ApiException.conflict("You already applied to this opening");
            }
            application.setStudentName(user.displayName());
            application.setStudentEmail(user.email());
            application.setResumeKey(resumeKey);
            application.setResumeLink(link);
            application.setCoverLetter(PlacementViews.blankToNull(request.coverLetter()));
            application.setStatus(Application.PENDING);
            application.setResponse(null);
            application.setDecidedAt(null);
            Application saved = applications.saveAndFlush(application);
            return PlacementViews.application(saved, recommendations.findByApplicationIdOrderByCreatedAtAsc(saved.getId()));
        });
    }

    /** Copies the upload away from its upload URL, so the file cannot change after applying. */
    private String secureResume(UUID studentId, String key) {
        if (!key.startsWith(resumePrefix(studentId)) || key.contains("..")) {
            throw ApiException.badRequest("resumeKey must be a file you uploaded");
        }
        if (!storage().exists(key)) {
            throw ApiException.badRequest("Your resume did not finish uploading. Attach it again");
        }
        String secured = resumePrefix(studentId) + "sent/" + UUID.randomUUID() + "/" + key.substring(key.lastIndexOf('/') + 1);
        storage().copy(key, secured);
        return secured;
    }

    @Transactional(readOnly = true)
    public List<ApplicationView> mine(AuthUser user) {
        return views(applications.findByStudentIdOrderByCreatedAtDesc(user.id()));
    }

    public ApplicationView withdraw(AuthUser user, UUID id) {
        Application application = applications.findForUpdate(id).filter(a -> a.getStudentId().equals(user.id()))
                .orElseThrow(() -> ApiException.notFound("Application not found"));
        if (Application.SELECTED.equals(application.getStatus()) || Application.REJECTED.equals(application.getStatus())) {
            throw ApiException.conflict("This application is already decided");
        }
        application.setStatus(Application.WITHDRAWN);
        return view(applications.saveAndFlush(application));
    }

    /** Applications of students in the teacher's courses. */
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public List<ApplicationView> teaching(AuthUser teacher) {
        Set<UUID> students = access.studentsOf(teacher);
        return students.isEmpty() ? List.of()
                : tx.execute(status -> views(applications.findOfStudents(students, Limit.of(TEACHER_LIST_LIMIT))));
    }

    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public ApplicationView get(AuthUser user, UUID id) {
        requireViewer(user, id);
        return tx.execute(status -> view(require(id)));
    }

    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public DownloadLink resume(AuthUser user, UUID id) {
        Application application = requireViewer(user, id);
        if (application.getResumeKey() == null) {
            throw ApiException.notFound("This application has no resume file");
        }
        return new DownloadLink(storage().presignDownload(application.getResumeKey()));
    }

    /** One recommendation per teacher and application; sending it again changes it. */
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public ApplicationView recommend(AuthUser teacher, UUID id, RecommendationRequest request) {
        Application current = tx.execute(status -> require(id));
        if (!access.studentsOf(teacher).contains(current.getStudentId())) {
            throw ApiException.notFound("Application not found");
        }
        return tx.execute(status -> {
            Application application = applications.findForUpdate(id).orElseThrow(() -> ApiException.notFound("Application not found"));
            if (Application.WITHDRAWN.equals(application.getStatus())) {
                throw ApiException.conflict("The student withdrew this application");
            }
            Optional<Recommendation> existing = recommendations.findByApplicationIdAndTeacherId(id, teacher.id());
            Recommendation recommendation = existing.orElseGet(() -> new Recommendation(id, teacher.id()));
            recommendation.setTeacherName(teacher.displayName());
            recommendation.setRating(request.rating());
            recommendation.setTechnicalSkills(PlacementViews.blankToNull(request.technicalSkills()));
            recommendation.setSoftSkills(PlacementViews.blankToNull(request.softSkills()));
            recommendation.setStrengths(PlacementViews.blankToNull(request.strengths()));
            recommendation.setImprovements(PlacementViews.blankToNull(request.improvements()));
            recommendation.setVerdict(request.verdict());
            recommendations.saveAndFlush(recommendation);
            if (existing.isEmpty()) {
                notifyStudent(application, teacher.displayName() + " wrote feedback for your application",
                        "Read what they said about your application to " + application.getJob().getCompany().getName() + ".", false);
            }
            return view(application);
        });
    }

    @Transactional(readOnly = true)
    public PageResponse<ApplicationView> all(String status, UUID jobId, Pageable pageable) {
        boolean anyStatus = status == null || status.isBlank();
        Page<Application> page = applications.search(anyStatus, anyStatus ? "" : status, jobId == null,
                jobId == null ? new UUID(0, 0) : jobId, pageable);
        Map<UUID, List<Recommendation>> notes = notes(page.getContent());
        return PageResponse.of(page, a -> PlacementViews.application(a, notes.getOrDefault(a.getId(), List.of())));
    }

    public ApplicationView decide(UUID id, StatusRequest request) {
        Application application = applications.findForUpdate(id).orElseThrow(() -> ApiException.notFound("Application not found"));
        if (Application.WITHDRAWN.equals(application.getStatus())) {
            throw ApiException.conflict("The student withdrew this application");
        }
        boolean changed = !application.getStatus().equals(request.status());
        application.setStatus(request.status());
        application.setResponse(PlacementViews.blankToNull(request.response()));
        application.setDecidedAt(Application.PENDING.equals(request.status()) ? null : Instant.now());
        if (changed && !Application.PENDING.equals(request.status())) {
            String company = application.getJob().getCompany().getName();
            String job = application.getJob().getTitle();
            switch (request.status()) {
                case Application.SHORTLISTED -> notifyStudent(application, "You are shortlisted at " + company,
                        "Your application for " + job + " was shortlisted. You can now download your recommendation letter.", true);
                case Application.SELECTED -> notifyStudent(application, "You are selected at " + company,
                        "Congratulations! " + company + " selected you for " + job + ".", true);
                default -> notifyStudent(application, "Update on your application to " + company,
                        "Your application for " + job + " was not selected this time.", true);
            }
        }
        return view(applications.saveAndFlush(application));
    }

    /** The letter quotes the teachers' recommendations and lists real certificates; nothing in it is made up. */
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public byte[] letterPdf(AuthUser user, UUID id) {
        ApplicationView application = get(user, id);
        if (user.isTeacher() && !user.isAdmin()) {
            throw ApiException.forbidden("Only the student and admins can download the letter");
        }
        if (!application.letterAvailable()) {
            throw ApiException.conflict("The letter is available once the application is shortlisted");
        }
        List<CertificateSummary> certificates = user.id().equals(application.studentId())
                ? enrollmentClient.myCertificates() : enrollmentClient.certificatesOf(application.studentId());
        return letter.render(application, certificates);
    }

    private void notifyStudent(Application application, String title, String body, boolean email) {
        outbox.enqueue(Events.NOTIFICATION_REQUESTED, NotificationRequestedEvent.of(application.getStudentId(), "placement", title, body,
                "/placements/application/" + application.getId(), email));
    }

    private Application requireViewer(AuthUser user, UUID id) {
        Application application = tx.execute(status -> require(id));
        boolean allowed = user.isAdmin() || application.getStudentId().equals(user.id())
                || (user.isTeacher() && access.studentsOf(user).contains(application.getStudentId()));
        if (!allowed) {
            throw ApiException.notFound("Application not found");
        }
        return application;
    }

    private Application require(UUID id) {
        return applications.findWithJob(id).orElseThrow(() -> ApiException.notFound("Application not found"));
    }

    private ApplicationView view(Application application) {
        return PlacementViews.application(application, recommendations.findByApplicationIdOrderByCreatedAtAsc(application.getId()));
    }

    private List<ApplicationView> views(List<Application> list) {
        Map<UUID, List<Recommendation>> notes = notes(list);
        return list.stream().map(a -> PlacementViews.application(a, notes.getOrDefault(a.getId(), List.of()))).toList();
    }

    private Map<UUID, List<Recommendation>> notes(List<Application> list) {
        return list.isEmpty() ? Map.of()
                : recommendations.findByApplicationIdInOrderByCreatedAtAsc(list.stream().map(Application::getId).toList()).stream()
                        .collect(Collectors.groupingBy(Recommendation::getApplicationId));
    }

    private static String resumePrefix(UUID studentId) {
        return StorageService.PRIVATE_PREFIX + "resumes/" + studentId + "/";
    }

    private StorageService storage() {
        return storage.getIfAvailable(() -> {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "File storage is not configured");
        });
    }
}
