package com.learnify.placement.service;

import com.learnify.common.storage.PresignedUpload;
import com.learnify.common.storage.StorageService;
import com.learnify.common.web.ApiException;
import com.learnify.placement.domain.Company;
import com.learnify.placement.domain.CompanyRepository;
import com.learnify.placement.domain.JobRepository;
import com.learnify.placement.web.PlacementDtos.CompanyRequest;
import com.learnify.placement.web.PlacementDtos.CompanyView;
import com.learnify.placement.web.PlacementDtos.UploadRequest;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional
public class CompanyService {

    private static final long MAX_LOGO_BYTES = 5L * 1024 * 1024;

    private final CompanyRepository companies;
    private final JobRepository jobs;
    private final ObjectProvider<StorageService> storage;

    @Transactional(readOnly = true)
    public List<CompanyView> partners() {
        return views(companies.findByMouSignedOnIsNotNullOrderByNameAsc(), false);
    }

    @Transactional(readOnly = true)
    public List<CompanyView> all() {
        return views(companies.findAllByOrderByNameAsc(), true);
    }

    private List<CompanyView> views(List<Company> list, boolean admin) {
        Map<UUID, Long> open = jobs.countOpenByCompany().stream().collect(Collectors.toMap(JobRepository.IdCount::getId,
                JobRepository.IdCount::getCount));
        return list.stream().map(c -> PlacementViews.company(c, open.getOrDefault(c.getId(), 0L), admin)).toList();
    }

    public CompanyView create(CompanyRequest request) {
        return save(new Company(), request);
    }

    public CompanyView update(UUID id, CompanyRequest request) {
        return save(require(id), request);
    }

    private CompanyView save(Company company, CompanyRequest request) {
        companies.findByNameIgnoreCase(request.name().trim()).filter(other -> !other.getId().equals(company.getId()))
                .ifPresent(other -> {
                    throw ApiException.conflict("A company with this name already exists");
                });
        company.setName(request.name().trim());
        company.setDescription(PlacementViews.blankToNull(request.description()));
        company.setIndustry(PlacementViews.blankToNull(request.industry()));
        company.setLocation(PlacementViews.blankToNull(request.location()));
        company.setWebsite(PlacementViews.blankToNull(request.website()));
        company.setLogoUrl(PlacementViews.blankToNull(request.logoUrl()));
        company.setContactEmail(PlacementViews.blankToNull(request.contactEmail()));
        company.setMouSignedOn(request.mouSignedOn());
        return PlacementViews.company(companies.saveAndFlush(company), 0, true);
    }

    /** Refuses while the company has openings, because deleting those would delete students' applications with them. */
    public void delete(UUID id) {
        Company company = require(id);
        if (jobs.existsByCompanyId(id)) {
            throw ApiException.conflict("Delete this company's openings first");
        }
        companies.delete(company);
    }

    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public PresignedUpload logoUpload(UploadRequest request) {
        if (!Set.of("image/png", "image/jpeg", "image/webp").contains(request.contentType().toLowerCase(Locale.ROOT))) {
            throw ApiException.badRequest("A logo must be a PNG, JPEG or WebP image");
        }
        StorageService.requireSize(request.sizeBytes(), MAX_LOGO_BYTES);
        StorageService service = storage.getIfAvailable(() -> {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "File storage is not configured");
        });
        return service.presignUpload(StorageService.buildKey(StorageService.PUBLIC_PREFIX + "companies/", request.fileName()),
                request.contentType(), request.sizeBytes());
    }

    Company require(UUID id) {
        return companies.findById(id).orElseThrow(() -> ApiException.notFound("Company not found"));
    }
}
