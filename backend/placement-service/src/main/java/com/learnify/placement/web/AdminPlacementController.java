package com.learnify.placement.web;

import com.learnify.common.storage.PresignedUpload;
import com.learnify.common.web.PageResponse;
import com.learnify.placement.service.ApplicationService;
import com.learnify.placement.service.CompanyService;
import com.learnify.placement.service.JobService;
import com.learnify.placement.service.PlacementStatsService;
import com.learnify.placement.web.PlacementDtos.ApplicationView;
import com.learnify.placement.web.PlacementDtos.CompanyRequest;
import com.learnify.placement.web.PlacementDtos.CompanyView;
import com.learnify.placement.web.PlacementDtos.JobRequest;
import com.learnify.placement.web.PlacementDtos.JobView;
import com.learnify.placement.web.PlacementDtos.PlacementStats;
import com.learnify.placement.web.PlacementDtos.StatusRequest;
import com.learnify.placement.web.PlacementDtos.UploadRequest;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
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
@RequestMapping("/api/admin/placements")
@RequiredArgsConstructor
@PreAuthorize("hasRole('admin')")
public class AdminPlacementController {

    private final CompanyService companyService;
    private final JobService jobService;
    private final ApplicationService applicationService;
    private final PlacementStatsService statsService;

    @GetMapping("/stats")
    public PlacementStats stats() {
        return statsService.stats();
    }

    @GetMapping("/companies")
    public List<CompanyView> companies() {
        return companyService.all();
    }

    @PostMapping("/companies")
    @ResponseStatus(HttpStatus.CREATED)
    public CompanyView createCompany(@Valid @RequestBody CompanyRequest request) {
        return companyService.create(request);
    }

    @PutMapping("/companies/{id}")
    public CompanyView updateCompany(@PathVariable UUID id, @Valid @RequestBody CompanyRequest request) {
        return companyService.update(id, request);
    }

    @DeleteMapping("/companies/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteCompany(@PathVariable UUID id) {
        companyService.delete(id);
    }

    @PostMapping("/logo-upload")
    public PresignedUpload logoUpload(@Valid @RequestBody UploadRequest request) {
        return companyService.logoUpload(request);
    }

    @GetMapping("/jobs")
    public PageResponse<JobView> jobs(@RequestParam(required = false) String q, @RequestParam(defaultValue = "0") int page,
                                      @RequestParam(defaultValue = "20") int size) {
        return jobService.all(q, page(page, size));
    }

    @PostMapping("/jobs")
    @ResponseStatus(HttpStatus.CREATED)
    public JobView createJob(@Valid @RequestBody JobRequest request) {
        return jobService.create(request);
    }

    @PutMapping("/jobs/{id}")
    public JobView updateJob(@PathVariable UUID id, @Valid @RequestBody JobRequest request) {
        return jobService.update(id, request);
    }

    @DeleteMapping("/jobs/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteJob(@PathVariable UUID id) {
        jobService.delete(id);
    }

    @GetMapping("/applications")
    public PageResponse<ApplicationView> applications(@RequestParam(required = false) String status,
                                                      @RequestParam(required = false) UUID jobId,
                                                      @RequestParam(defaultValue = "0") int page,
                                                      @RequestParam(defaultValue = "20") int size) {
        return applicationService.all(status, jobId, page(page, size));
    }

    @PutMapping("/applications/{id}/status")
    public ApplicationView decide(@PathVariable UUID id, @Valid @RequestBody StatusRequest request) {
        return applicationService.decide(id, request);
    }

    private static PageRequest page(int page, int size) {
        return PageRequest.of(Math.max(page, 0), Math.max(1, Math.min(size, 100)), Sort.by(Sort.Direction.DESC, "createdAt"));
    }
}
