package com.learnify.enrollment.service;

import com.learnify.enrollment.domain.Certificate;
import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.text.Normalizer;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDDocumentInformation;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.springframework.stereotype.Component;

/**
 * Draws the certificate as an A4 landscape PDF with PDFBox. Uses the standard PDF fonts (no font files to ship);
 * characters they cannot encode are transliterated or replaced.
 */
@Component
public class CertificatePdfRenderer {

    /** Dates on certificates are Indian dates. */
    static final ZoneId ZONE = ZoneId.of("Asia/Kolkata");

    private static final Color NAVY = new Color(0x1E, 0x29, 0x4B);
    private static final Color BLUE = new Color(0x25, 0x63, 0xEB);
    private static final Color GOLD = new Color(0xC9, 0x9A, 0x2E);
    private static final Color GREY = new Color(0x55, 0x5F, 0x73);
    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("d MMMM yyyy", Locale.ENGLISH)
            .withZone(ZONE);

    public byte[] render(Certificate certificate) {
        PDType1Font serifBold = new PDType1Font(Standard14Fonts.FontName.TIMES_BOLD);
        PDType1Font serifItalic = new PDType1Font(Standard14Fonts.FontName.TIMES_ITALIC);
        PDType1Font sans = new PDType1Font(Standard14Fonts.FontName.HELVETICA);
        PDType1Font sansBold = new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD);

        try (PDDocument document = new PDDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            PDPage page = new PDPage(new PDRectangle(PDRectangle.A4.getHeight(), PDRectangle.A4.getWidth()));
            document.addPage(page);
            PDDocumentInformation info = document.getDocumentInformation();
            info.setTitle("Certificate " + certificate.getCertificateNumber());
            info.setAuthor("Learnify");

            float width = page.getMediaBox().getWidth();
            float height = page.getMediaBox().getHeight();
            try (PDPageContentStream cs = new PDPageContentStream(document, page)) {
                // Frame: navy band across the top inside a blue outer border, gold inner border.
                cs.setNonStrokingColor(NAVY);
                cs.addRect(18, height - 88, width - 36, 70);
                cs.fill();
                cs.setStrokingColor(BLUE);
                cs.setLineWidth(6);
                cs.addRect(18, 18, width - 36, height - 36);
                cs.stroke();
                cs.setStrokingColor(GOLD);
                cs.setLineWidth(1.5f);
                cs.addRect(30, 30, width - 60, height - 130);
                cs.stroke();

                centered(cs, sansBold, 22, Color.WHITE, "LEARNIFY", width, height - 61);
                centered(cs, serifBold, 40, NAVY, "Certificate of Completion", width, height - 140);
                centered(cs, sans, 14, GREY, "This is to certify that", width, height - 190);
                centered(cs, serifBold, fitSize(serifBold, certificate.getStudentName(), 34, width - 160), BLUE,
                        certificate.getStudentName(), width, height - 240);

                cs.setStrokingColor(GOLD);
                cs.setLineWidth(1);
                cs.moveTo(width / 2 - 180, height - 252);
                cs.lineTo(width / 2 + 180, height - 252);
                cs.stroke();

                centered(cs, sans, 14, GREY, "has successfully completed the course", width, height - 285);
                centered(cs, serifItalic, fitSize(serifItalic, certificate.getCourseTitle(), 26, width - 160), NAVY,
                        certificate.getCourseTitle(), width, height - 325);

                String issued = "Issued on " + DATE.format(certificate.getIssuedAt());
                centered(cs, sans, 12, GREY, issued, width, 150);
                if (certificate.getTeacherName() != null && !certificate.getTeacherName().isBlank()) {
                    centered(cs, sansBold, 13, NAVY, certificate.getTeacherName(), width, 115);
                    centered(cs, sans, 10, GREY, "Instructor", width, 100);
                }
                centered(cs, sans, 10, GREY, "Certificate number " + certificate.getCertificateNumber()
                        + "  -  verify it in the Learnify app", width, 48);
            }
            document.save(out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new UncheckedIOException("Could not render certificate", e);
        }
    }

    private static void centered(PDPageContentStream cs, PDType1Font font, float size, Color color, String text,
                                 float pageWidth, float y) throws IOException {
        String safe = encodable(font, text);
        float textWidth = font.getStringWidth(safe) / 1000 * size;
        cs.beginText();
        cs.setFont(font, size);
        cs.setNonStrokingColor(color);
        cs.newLineAtOffset((pageWidth - textWidth) / 2, y);
        cs.showText(safe);
        cs.endText();
    }

    /** Shrinks long names and titles so they fit the page. */
    private static float fitSize(PDType1Font font, String text, float preferred, float maxWidth) throws IOException {
        float width = font.getStringWidth(encodable(font, text)) / 1000 * preferred;
        return width <= maxWidth ? preferred : Math.max(12, preferred * maxWidth / width);
    }

    /** Strips accents (é becomes e) and replaces characters the standard fonts cannot draw. */
    static String encodable(PDType1Font font, String text) {
        String stripped = Normalizer.normalize(text == null ? "" : text, Normalizer.Form.NFD).replaceAll("\\p{M}+", "");
        StringBuilder safe = new StringBuilder(stripped.length());
        stripped.codePoints().forEach(cp -> {
            String ch = new String(Character.toChars(cp));
            try {
                font.encode(ch);
                safe.append(ch);
            } catch (IOException | IllegalArgumentException e) {
                safe.append('?');
            }
        });
        return safe.toString();
    }
}
