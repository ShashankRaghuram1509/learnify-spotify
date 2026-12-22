package com.learnify.common.client;

import com.learnify.common.web.ApiException;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;

public class CourseClient {

    private final RestClient restClient;

    public CourseClient(RestClient restClient) {
        this.restClient = restClient;
    }

    public Optional<CourseSummary> findSummary(UUID courseId) {
        try {
            return Optional.ofNullable(restClient.get()
                    .uri("/api/courses/{id}/summary", courseId)
                    .retrieve()
                    .body(CourseSummary.class));
        } catch (HttpClientErrorException.NotFound e) {
            return Optional.empty();
        }
    }

    public CourseSummary getSummary(UUID courseId) {
        return findSummary(courseId).orElseThrow(() -> ApiException.notFound("Course not found"));
    }

    public List<CourseSummary> findSummaries(Collection<UUID> courseIds) {
        if (courseIds.isEmpty()) {
            return List.of();
        }
        String ids = courseIds.stream().distinct().map(UUID::toString).collect(Collectors.joining(","));
        List<CourseSummary> summaries = restClient.get()
                .uri(uri -> uri.path("/api/courses/summaries").queryParam("ids", ids).build())
                .retrieve()
                .body(new ParameterizedTypeReference<List<CourseSummary>>() { });
        return summaries == null ? List.of() : summaries;
    }
}
