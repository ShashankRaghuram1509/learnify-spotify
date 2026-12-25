package com.learnify.placement.service;

import com.learnify.placement.domain.Application;
import com.learnify.placement.domain.Company;
import com.learnify.placement.domain.Job;
import com.learnify.placement.domain.Recommendation;
import com.learnify.placement.domain.SavedJob;
import com.learnify.placement.web.PlacementDtos.ApplicationView;
import com.learnify.placement.web.PlacementDtos.CompanyView;
import com.learnify.placement.web.PlacementDtos.JobView;
import com.learnify.placement.web.PlacementDtos.RecommendationView;
import com.learnify.placement.web.PlacementDtos.SavedJobView;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Locale;

final class PlacementViews {

    static final ZoneId INDIA = ZoneId.of("Asia/Kolkata");

    private PlacementViews() {
    }

    static CompanyView company(Company c, long openJobs, boolean admin) {
        return new CompanyView(c.getId(), c.getName(), c.getDescription(), c.getIndustry(), c.getLocation(), c.getWebsite(),
                c.getLogoUrl(), admin ? c.getContactEmail() : null, c.getMouSignedOn(), openJobs, c.getCreatedAt());
    }

    static JobView job(Job j, Long applications, Application mine) {
        return new JobView(j.getId(), j.getCompany().getId(), j.getCompany().getName(), j.getCompany().getLogoUrl(), j.getTitle(),
                j.getDescription(), j.getLocation(), j.getEmploymentType(), j.getExperienceLevel(), j.getSalaryMin(), j.getSalaryMax(),
                List.copyOf(j.getSkills()), j.getApplyBy(), j.getStatus(), j.isOpen(LocalDate.now(INDIA)), j.getCreatedAt(),
                applications, mine == null ? null : mine.getId(), mine == null ? null : mine.getStatus());
    }

    static ApplicationView application(Application a, List<Recommendation> recommendations) {
        Job job = a.getJob();
        return new ApplicationView(a.getId(), a.getStudentId(), a.getStudentName(), a.getStudentEmail(), job.getId(), job.getTitle(),
                job.getCompany().getName(), job.getCompany().getLogoUrl(), a.getStatus(), a.getCoverLetter(), a.getResumeKey() != null,
                a.getResumeLink(), a.getResponse(), a.getCreatedAt(), a.getDecidedAt(), a.earnsLetter(),
                recommendations.stream().map(PlacementViews::recommendation).toList());
    }

    static RecommendationView recommendation(Recommendation r) {
        return new RecommendationView(r.getId(), r.getTeacherId(), r.getTeacherName(), r.getRating(), r.getTechnicalSkills(),
                r.getSoftSkills(), r.getStrengths(), r.getImprovements(), r.getVerdict(), r.getUpdatedAt());
    }

    static SavedJobView saved(SavedJob s) {
        return new SavedJobView(s.getId(), s.getSource(), s.getExternalId(), s.getTitle(), s.getCompany(), s.getLocation(), s.getUrl(),
                s.getCreatedAt());
    }

    static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    /** A LIKE pattern that finds the text anywhere; wildcards the user typed are taken literally. */
    static String contains(String text) {
        String plain = text == null ? "" : text.trim().toLowerCase(Locale.ROOT);
        return "%" + plain.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%";
    }
}
