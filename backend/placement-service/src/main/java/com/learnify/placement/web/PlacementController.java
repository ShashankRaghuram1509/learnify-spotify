package com.learnify.placement.web;

import com.learnify.common.security.AuthUser;
import com.learnify.common.storage.PresignedUpload;
import com.learnify.common.web.ApiException;
import com.learnify.common.web.PageResponse;
import com.learnify.placement.boards.JobBoards;
import com.learnify.placement.service.ApplicationService;
import com.learnify.placement.service.CompanyService;
import com.learnify.placement.service.JobService;
import com.learnify.placement.service.PlacementAccess;
import com.learnify.placement.service.SavedJobService;
import com.learnify.placement.web.PlacementDtos.ApplicationView;
import com.learnify.placement.web.PlacementDtos.ApplyRequest;
import com.learnify.placement.web.PlacementDtos.CompanyView;
import com.learnify.placement.web.PlacementDtos.DownloadLink;
import com.learnify.placement.web.PlacementDtos.ExternalJobs;
import com.learnify.placement.web.PlacementDtos.JobView;
import com.learnify.placement.web.PlacementDtos.RecommendationRequest;
import com.learnify.placement.web.PlacementDtos.SaveJobRequest;
import com.learnify.placement.web.PlacementDtos.SavedJobView;
import com.learnify.placement.web.PlacementDtos.UploadRequest;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/placements")
@RequiredArgsConstructor
public class PlacementController {

    private final CompanyService companyService;
    private final JobService jobService;
    private final ApplicationService applicationService;
    private final SavedJobService savedJobService;
    private final PlacementAccess access;
    private final JobBoards jobBoards;

    /** Public: companies that signed an agreement with Learnify. */
    @GetMapping("/companies")
    public List<CompanyView> partners() {
        return companyService.partners();
    }

    @GetMapping("/jobs")
    public PageResponse<JobView> jobs(AuthUser user, @RequestParam(required = false) String q,
                                      @RequestParam(required = false) String type,
                                      @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return jobService.open(user, q, type, PageRequest.of(Math.max(page, 0), Math.max(1, Math.min(size, 50)),
                Sort.by(Sort.Direction.DESC, "createdAt")));
    }

    @GetMapping("/jobs/{id}")
    public JobView job(AuthUser user, @PathVariable UUID id) {
        return jobService.get(user, id);
    }

    @PostMapping("/resume-upload")
    public PresignedUpload resumeUpload(AuthUser user, @Valid @RequestBody UploadRequest request) {
        return applicationService.resumeUpload(user, request);
    }

    @PostMapping("/jobs/{id}/apply")
    @ResponseStatus(HttpStatus.CREATED)
    public ApplicationView apply(AuthUser user, @PathVariable UUID id, @Valid @RequestBody ApplyRequest request) {
        return applicationService.apply(user, id, request);
    }

    @GetMapping("/applications/me")
    public List<ApplicationView> mine(AuthUser user) {
        return applicationService.mine(user);
    }

    @GetMapping("/applications/teaching")
    @PreAuthorize("hasRole('teacher')")
    public List<ApplicationView> teaching(AuthUser user) {
        return applicationService.teaching(user);
    }

    @GetMapping("/applications/{id}")
    public ApplicationView application(AuthUser user, @PathVariable UUID id) {
        return applicationService.get(user, id);
    }

    @PostMapping("/applications/{id}/withdraw")
    public ApplicationView withdraw(AuthUser user, @PathVariable UUID id) {
        return applicationService.withdraw(user, id);
    }

    @GetMapping("/applications/{id}/resume")
    public DownloadLink resume(AuthUser user, @PathVariable UUID id) {
        return applicationService.resume(user, id);
    }

    @GetMapping("/applications/{id}/letter")
    public ResponseEntity<byte[]> letter(AuthUser user, @PathVariable UUID id) {
        return ResponseEntity.ok().contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename("recommendation-letter.pdf").build().toString())
                .body(applicationService.letterPdf(user, id));
    }

    @PutMapping("/applications/{id}/recommendation")
    @PreAuthorize("hasRole('teacher')")
    public ApplicationView recommend(AuthUser user, @PathVariable UUID id, @Valid @RequestBody RecommendationRequest request) {
        return applicationService.recommend(user, id, request);
    }

    /** Openings on other job boards. */
    @GetMapping("/external")
    public ExternalJobs external(AuthUser user, @RequestParam String q, @RequestParam(required = false) String location,
                                 @RequestParam(defaultValue = "1") int page) {
        access.requireMember(user);
        if (q.isBlank() || q.length() > 100 || (location != null && location.length() > 100)) {
            throw ApiException.badRequest("Type a job title or skill, up to 100 characters");
        }
        int safePage = Math.max(1, Math.min(page, 10));
        return new ExternalJobs(jobBoards.isConfigured(), safePage,
                jobBoards.isConfigured() ? jobBoards.search(q, location, safePage) : List.of());
    }

    @GetMapping("/saved")
    public List<SavedJobView> saved(AuthUser user) {
        return savedJobService.list(user);
    }

    @PostMapping("/saved")
    @ResponseStatus(HttpStatus.CREATED)
    public SavedJobView save(AuthUser user, @Valid @RequestBody SaveJobRequest request) {
        return savedJobService.save(user, request);
    }

    @DeleteMapping("/saved/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void unsave(AuthUser user, @PathVariable UUID id) {
        savedJobService.remove(user, id);
    }
}
