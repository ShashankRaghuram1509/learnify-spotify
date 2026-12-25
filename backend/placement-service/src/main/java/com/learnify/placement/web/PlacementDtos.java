package com.learnify.placement.web;

import com.learnify.placement.boards.JobBoards.ExternalJob;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class PlacementDtos {

    private PlacementDtos() {
    }

    public record CompanyView(UUID id, String name, String description, String industry, String location, String website,
                              String logoUrl, String contactEmail, LocalDate mouSignedOn, long openJobs, Instant createdAt) {
    }

    public record CompanyRequest(
            @NotBlank @Size(max = 200) String name,
            @Size(max = 5000) String description,
            @Size(max = 100) String industry,
            @Size(max = 200) String location,
            @Size(max = 1000) @Pattern(regexp = WEB_ADDRESS, message = "must start with https:// or http://") String website,
            @Size(max = 1000) @Pattern(regexp = WEB_ADDRESS, message = "must start with https:// or http://") String logoUrl,
            @Email @Size(max = 320) String contactEmail,
            LocalDate mouSignedOn) {
    }

    /** applications is only filled for admins; myApplicationId and myStatus only for the student who applied. */
    public record JobView(UUID id, UUID companyId, String companyName, String companyLogoUrl, String title, String description,
                          String location, String employmentType, String experienceLevel, BigDecimal salaryMin,
                          BigDecimal salaryMax, List<String> skills, LocalDate applyBy, String status, boolean open,
                          Instant createdAt, Long applications, UUID myApplicationId, String myStatus) {
    }

    public record JobRequest(
            @NotNull UUID companyId,
            @NotBlank @Size(max = 200) String title,
            @Size(max = 10000) String description,
            @Size(max = 200) String location,
            @NotBlank @Pattern(regexp = "full_time|part_time|internship|contract",
                    message = "must be full_time, part_time, internship or contract") String employmentType,
            @NotBlank @Pattern(regexp = "entry|mid|senior", message = "must be entry, mid or senior") String experienceLevel,
            @DecimalMin("0") @Digits(integer = 10, fraction = 2) BigDecimal salaryMin,
            @DecimalMin("0") @Digits(integer = 10, fraction = 2) BigDecimal salaryMax,
            @Size(max = 30) List<@NotBlank @Size(max = 60) String> skills,
            LocalDate applyBy,
            @Pattern(regexp = "active|closed", message = "must be active or closed") String status) {
    }

    /** Give an uploaded resume (resumeKey) or a link to one. */
    public record ApplyRequest(
            @Size(max = 500) String resumeKey,
            @Size(max = 1000) @Pattern(regexp = WEB_ADDRESS, message = "must start with https:// or http://") String resumeLink,
            @Size(max = 5000) String coverLetter) {
    }

    public record ApplicationView(UUID id, UUID studentId, String studentName, String studentEmail, UUID jobId, String jobTitle,
                                  String companyName, String companyLogoUrl, String status, String coverLetter, boolean hasResumeFile,
                                  String resumeLink, String response, Instant appliedAt, Instant decidedAt, boolean letterAvailable,
                                  List<RecommendationView> recommendations) {
    }

    public record RecommendationView(UUID id, UUID teacherId, String teacherName, int rating, String technicalSkills,
                                     String softSkills, String strengths, String improvements, String verdict, Instant updatedAt) {
    }

    public record RecommendationRequest(
            @Min(1) @Max(5) int rating,
            @Size(max = 2000) String technicalSkills,
            @Size(max = 2000) String softSkills,
            @Size(max = 2000) String strengths,
            @Size(max = 2000) String improvements,
            @NotBlank @Pattern(regexp = "highly_recommended|recommended|not_recommended",
                    message = "must be highly_recommended, recommended or not_recommended") String verdict) {
    }

    public record StatusRequest(
            @NotBlank @Pattern(regexp = "pending|shortlisted|selected|rejected",
                    message = "must be pending, shortlisted, selected or rejected") String status,
            @Size(max = 5000) String response) {
    }

    public record UploadRequest(
            @NotBlank @Size(max = 200) String fileName,
            @NotBlank @Pattern(regexp = "[\\w.+-]+/[\\w.+-]+", message = "must be a MIME type") String contentType,
            @NotNull Long sizeBytes) {
    }

    public record DownloadLink(String url) {
    }

    /** configured is false when this installation has no job board keys. */
    public record ExternalJobs(boolean configured, int page, List<ExternalJob> jobs) {
    }

    public record SaveJobRequest(
            @NotBlank @Pattern(regexp = "adzuna|jsearch", message = "must be adzuna or jsearch") String source,
            @NotBlank @Size(max = 300) String externalId,
            @NotBlank @Size(max = 300) String title,
            @Size(max = 300) String company,
            @Size(max = 300) String location,
            @NotBlank @Size(max = 2000) @Pattern(regexp = WEB_ADDRESS, message = "must start with https:// or http://") String url) {
    }

    public record SavedJobView(UUID id, String source, String externalId, String title, String company, String location,
                               String url, Instant savedAt) {
    }

    public record PlacementStats(long companies, long partners, long openJobs, long applications, long pending, long shortlisted,
                                 long selected, long rejected) {
    }

    static final String WEB_ADDRESS = "(?i)^$|^https?://\\S+$";
}
