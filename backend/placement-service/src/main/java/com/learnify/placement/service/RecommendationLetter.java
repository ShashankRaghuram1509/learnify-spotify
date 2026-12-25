package com.learnify.placement.service;

import com.learnify.common.client.CertificateSummary;
import com.learnify.placement.domain.Recommendation;
import com.learnify.placement.web.PlacementDtos.ApplicationView;
import com.learnify.placement.web.PlacementDtos.RecommendationView;
import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.io.Closeable;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.text.Normalizer;
import java.time.Instant;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.springframework.stereotype.Component;

/** Draws the recommendation letter as an A4 PDF. Long feedback continues on more pages. */
@Component
public class RecommendationLetter {

    private static final float MARGIN = 62;
    private static final Color NAVY = new Color(0x12, 0x18, 0x3A);
    private static final Color BLUE = new Color(0x1B, 0x3F, 0xD6);
    private static final Color GREY = new Color(0x55, 0x5F, 0x73);
    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("d MMMM yyyy", Locale.ENGLISH)
            .withZone(PlacementViews.INDIA);

    public byte[] render(ApplicationView application, List<CertificateSummary> certificates) {
        try (PDDocument document = new PDDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            document.getDocumentInformation().setTitle("Recommendation letter for " + application.studentName());
            document.getDocumentInformation().setAuthor("Learnify");
            try (Writer w = new Writer(document)) {
                w.heading("LEARNIFY", 20, BLUE);
                w.paragraph("Placement team", GREY);
                w.space(18);
                w.paragraph(DATE.format(Instant.now()), GREY);
                w.space(10);
                w.paragraph("To the hiring team at " + application.companyName(), NAVY);
                w.space(12);
                w.heading("Recommendation for " + application.studentName(), 16, NAVY);
                w.space(4);
                w.paragraph(application.studentName() + " is a student at Learnify and applied for the position of "
                        + application.jobTitle() + " on " + DATE.format(application.appliedAt()) + ".", NAVY);
                if (!certificates.isEmpty()) {
                    w.section("Courses completed");
                    for (CertificateSummary c : certificates) {
                        w.paragraph("- " + c.courseTitle() + " (certificate " + c.certificateNumber() + ", "
                                + DATE.format(c.issuedAt()) + ")", NAVY);
                    }
                }
                List<RecommendationView> positive = application.recommendations().stream()
                        .filter(r -> !Recommendation.NOT_RECOMMENDED.equals(r.verdict())).toList();
                if (!positive.isEmpty()) {
                    w.section(positive.size() == 1 ? "What their teacher says" : "What their teachers say");
                    for (RecommendationView r : positive) {
                        w.bold(r.teacherName() + " - " + ("highly_recommended".equals(r.verdict()) ? "highly recommends" : "recommends")
                                + " this student (" + r.rating() + " out of 5)");
                        w.labelled("Technical skills", r.technicalSkills());
                        w.labelled("Soft skills", r.softSkills());
                        w.labelled("Strengths", r.strengths());
                        w.space(6);
                    }
                }
                w.space(14);
                w.paragraph(certificates.isEmpty() ? "Issued by the Learnify placement team."
                        : "Issued by the Learnify placement team. Certificate numbers can be checked in the Learnify app.", GREY);
            }
            document.save(out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new UncheckedIOException("Could not render the letter", e);
        }
    }

    /** Writes wrapped text from top to bottom and adds pages as needed. */
    private static final class Writer implements Closeable {
        private final PDDocument document;
        private final PDType1Font sans = new PDType1Font(Standard14Fonts.FontName.HELVETICA);
        private final PDType1Font sansBold = new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD);
        private PDPageContentStream cs;
        private float y;

        Writer(PDDocument document) throws IOException {
            this.document = document;
            newPage();
        }

        private void newPage() throws IOException {
            if (cs != null) {
                cs.close();
            }
            PDPage page = new PDPage(PDRectangle.A4);
            document.addPage(page);
            cs = new PDPageContentStream(document, page);
            y = PDRectangle.A4.getHeight() - MARGIN;
        }

        void space(float points) {
            y -= points;
        }

        void heading(String text, float size, Color color) throws IOException {
            write(text, sansBold, size, color);
        }

        void section(String text) throws IOException {
            space(12);
            write(text, sansBold, 12, BLUE);
            space(3);
        }

        void bold(String text) throws IOException {
            write(text, sansBold, 11, NAVY);
        }

        void paragraph(String text, Color color) throws IOException {
            write(text, sans, 11, color);
        }

        void labelled(String label, String text) throws IOException {
            if (text != null && !text.isBlank()) {
                write(label + ": " + text, sans, 11, NAVY);
            }
        }

        private void write(String text, PDType1Font font, float size, Color color) throws IOException {
            for (String line : wrap(font, size, text)) {
                if (y < MARGIN + size) {
                    newPage();
                }
                y -= size * 1.4f;
                cs.beginText();
                cs.setFont(font, size);
                cs.setNonStrokingColor(color);
                cs.newLineAtOffset(MARGIN, y);
                cs.showText(line);
                cs.endText();
            }
        }

        private static List<String> wrap(PDType1Font font, float size, String text) throws IOException {
            float width = PDRectangle.A4.getWidth() - 2 * MARGIN;
            List<String> lines = new ArrayList<>();
            for (String paragraph : text.split("\\R")) {
                StringBuilder line = new StringBuilder();
                for (String word : encodable(font, paragraph).trim().split("\\s+")) {
                    String rest = word;
                    // A word longer than a whole line (a long URL) is cut.
                    while (textWidth(font, size, rest) > width) {
                        int cut = rest.length();
                        while (textWidth(font, size, rest.substring(0, cut)) > width) {
                            cut--;
                        }
                        if (!line.isEmpty()) {
                            lines.add(line.toString());
                            line.setLength(0);
                        }
                        lines.add(rest.substring(0, cut));
                        rest = rest.substring(cut);
                    }
                    if (!line.isEmpty() && textWidth(font, size, line + " " + rest) > width) {
                        lines.add(line.toString());
                        line.setLength(0);
                    }
                    line.append(line.isEmpty() ? "" : " ").append(rest);
                }
                lines.add(line.toString());
            }
            return lines;
        }

        private static float textWidth(PDType1Font font, float size, String text) throws IOException {
            return font.getStringWidth(text) / 1000 * size;
        }

        @Override
        public void close() throws IOException {
            cs.close();
        }
    }

    /** Strips accents and replaces characters that the standard PDF fonts cannot draw. */
    static String encodable(PDType1Font font, String text) {
        String stripped = Normalizer.normalize(text, Normalizer.Form.NFD).replaceAll("\\p{M}+", "");
        StringBuilder safe = new StringBuilder(stripped.length());
        stripped.codePoints().forEach(cp -> {
            String ch = new String(Character.toChars(cp));
            try {
                font.encode(ch);
                safe.append(ch);
            } catch (IOException | IllegalArgumentException e) {
                safe.append(Character.isWhitespace(cp) ? ' ' : '?');
            }
        });
        return safe.toString();
    }
}
