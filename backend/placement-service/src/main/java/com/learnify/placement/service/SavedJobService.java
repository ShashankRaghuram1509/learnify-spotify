package com.learnify.placement.service;

import com.learnify.common.security.AuthUser;
import com.learnify.common.web.ApiException;
import com.learnify.placement.domain.SavedJob;
import com.learnify.placement.domain.SavedJobRepository;
import com.learnify.placement.web.PlacementDtos.SaveJobRequest;
import com.learnify.placement.web.PlacementDtos.SavedJobView;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional
public class SavedJobService {

    private static final int MAX_SAVED = 200;

    private final SavedJobRepository savedJobs;

    @Transactional(readOnly = true)
    public List<SavedJobView> list(AuthUser user) {
        return savedJobs.findByStudentIdOrderByCreatedAtDesc(user.id()).stream().map(PlacementViews::saved).toList();
    }

    public SavedJobView save(AuthUser user, SaveJobRequest request) {
        return PlacementViews.saved(savedJobs.findByStudentIdAndSourceAndExternalId(user.id(), request.source(), request.externalId())
                .orElseGet(() -> {
                    if (savedJobs.countByStudentId(user.id()) >= MAX_SAVED) {
                        throw ApiException.conflict("You can keep " + MAX_SAVED + " jobs. Remove some first");
                    }
                    return savedJobs.saveAndFlush(new SavedJob(user.id(), request.source(), request.externalId(), request.title(),
                            request.company(), request.location(), request.url()));
                }));
    }

    public void remove(AuthUser user, UUID id) {
        savedJobs.findByIdAndStudentId(id, user.id()).ifPresent(savedJobs::delete);
    }
}
