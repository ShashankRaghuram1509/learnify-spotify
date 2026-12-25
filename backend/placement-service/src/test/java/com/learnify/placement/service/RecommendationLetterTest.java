package com.learnify.placement.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.learnify.common.client.CertificateSummary;
import com.learnify.placement.web.PlacementDtos.ApplicationView;
import com.learnify.placement.web.PlacementDtos.RecommendationView;
import java.io.IOException;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.junit.jupiter.api.Test;

class RecommendationLetterTest {

    private static RecommendationView recommendation(String verdict, String strengths) {
        return new RecommendationView(UUID.randomUUID(), UUID.randomUUID(), "Asha Rao", 5, null, null, strengths, "Private note", verdict,
                Instant.now());
    }

    private static ApplicationView application(RecommendationView... recommendations) {
        return new ApplicationView(UUID.randomUUID(), UUID.randomUUID(), "Ravi \u0930\u0935\u093f", "ravi@learnify.test", UUID.randomUUID(),
                "Developer", "Acme", null, "shortlisted", null, false, null, null, Instant.now(), Instant.now(), true,
                List.of(recommendations));
    }

    private static String text(byte[] pdf) throws IOException {
        try (PDDocument document = Loader.loadPDF(pdf)) {
            return new PDFTextStripper().getText(document).replaceAll("\\s+", " ");
        }
    }

    @Test
    void quotesPositiveFeedbackAndRealCertificatesOnly() throws IOException {
        String letter = text(new RecommendationLetter().render(
                application(recommendation("recommended", "Writes clean code"), recommendation("not_recommended", "Rarely on time")),
                List.of(new CertificateSummary(UUID.randomUUID(), "LRN-2026-ABCDEFGH", "Java Basics", "Asha Rao", Instant.now()))));

        assertThat(letter).contains("Acme", "Writes clean code", "LRN-2026-ABCDEFGH", "Java Basics");
        assertThat(letter).doesNotContain("Rarely on time", "Private note");
    }

    @Test
    void longFeedbackAndVeryLongWordsContinueOnMorePages() throws IOException {
        byte[] pdf = new RecommendationLetter().render(
                application(recommendation("recommended", "word ".repeat(1500) + "x".repeat(400) + " theend")), List.of());

        try (PDDocument document = Loader.loadPDF(pdf)) {
            assertThat(document.getNumberOfPages()).isGreaterThan(1);
        }
        assertThat(text(pdf)).contains("theend");
    }
}
