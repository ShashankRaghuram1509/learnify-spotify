package com.learnify.common.client;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import java.time.Instant;
import java.util.UUID;

@JsonIgnoreProperties(ignoreUnknown = true)
public record CertificateSummary(UUID id, String certificateNumber, String courseTitle, String teacherName, Instant issuedAt) {
}
