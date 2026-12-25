package com.learnify.placement.service;

import com.learnify.common.security.AuthUser;
import com.learnify.common.web.ApiException;
import com.learnify.common.web.PageResponse;
import com.learnify.placement.domain.Application;
import com.learnify.placement.domain.ApplicationRepository;
import com.learnify.placement.domain.Job;
import com.learnify.placement.domain.JobRepository;
import com.learnify.placement.web.PlacementDtos.JobRequest;
import com.learnify.placement.web.PlacementDtos.JobView;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

@Service
@RequiredArgsConstructor
@Transactional
public class JobService {

    private final JobRepository jobs;
    private final ApplicationRepository applications;
    private final CompanyService companies;
    private final PlacementAccess access;
    private final TransactionTemplate tx;

    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public PageResponse<JobView> open(AuthUser user, String query, String type, Pageable pageable) {
        access.requireMember(user);
        return tx.execute(status -> {
            boolean anyType = type == null || type.isBlank();
            Page<Job> page = jobs.searchOpen(PlacementViews.contains(query), anyType, anyType ? "" : type,
                    LocalDate.now(PlacementViews.INDIA), pageable);
            Map<UUID, Application> mine = mine(user, page.getContent());
            return PageResponse.of(page, job -> PlacementViews.job(job, null, mine.get(job.getId())));
        });
    }

    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public JobView get(AuthUser user, UUID id) {
        access.requireMember(user);
        return tx.execute(status -> {
            Job job = require(id);
            return PlacementViews.job(job, null, mine(user, List.of(job)).get(id));
        });
    }

    private Map<UUID, Application> mine(AuthUser user, List<Job> page) {
        if (page.isEmpty()) {
            return Map.of();
        }
        return applications.findByStudentIdAndJobIdIn(user.id(), page.stream().map(Job::getId).toList()).stream()
                .collect(Collectors.toMap(a -> a.getJob().getId(), Function.identity()));
    }

    @Transactional(readOnly = true)
    public PageResponse<JobView> all(String query, Pageable pageable) {
        Page<Job> page = jobs.searchAll(PlacementViews.contains(query), pageable);
        Map<UUID, Long> counts = page.isEmpty() ? Map.of()
                : applications.countByJob(page.getContent().stream().map(Job::getId).toList()).stream()
                        .collect(Collectors.toMap(JobRepository.IdCount::getId, JobRepository.IdCount::getCount));
        return PageResponse.of(page, job -> PlacementViews.job(job, counts.getOrDefault(job.getId(), 0L), null));
    }

    public JobView create(JobRequest request) {
        return save(new Job(), request);
    }

    public JobView update(UUID id, JobRequest request) {
        return save(require(id), request);
    }

    private JobView save(Job job, JobRequest request) {
        if (request.salaryMin() != null && request.salaryMax() != null && request.salaryMax().compareTo(request.salaryMin()) < 0) {
            throw ApiException.badRequest("The highest salary cannot be below the lowest");
        }
        job.setCompany(companies.require(request.companyId()));
        job.setTitle(request.title().trim());
        job.setDescription(PlacementViews.blankToNull(request.description()));
        job.setLocation(PlacementViews.blankToNull(request.location()));
        job.setEmploymentType(request.employmentType());
        job.setExperienceLevel(request.experienceLevel());
        job.setSalaryMin(request.salaryMin());
        job.setSalaryMax(request.salaryMax());
        job.setSkills(request.skills() == null ? new ArrayList<>()
                : new ArrayList<>(request.skills().stream().map(String::trim).distinct().toList()));
        job.setApplyBy(request.applyBy());
        job.setStatus(request.status() == null ? Job.ACTIVE : request.status());
        return PlacementViews.job(jobs.saveAndFlush(job), null, null);
    }

    /** Only an opening nobody applied to can go; one with applications is closed instead, which keeps their history. */
    public void delete(UUID id) {
        Job job = require(id);
        if (applications.existsByJobId(id)) {
            throw ApiException.conflict("Students applied to this opening. Close it instead of deleting it");
        }
        jobs.delete(job);
    }

    Job require(UUID id) {
        return jobs.findWithCompany(id).orElseThrow(() -> ApiException.notFound("Opening not found"));
    }
}
