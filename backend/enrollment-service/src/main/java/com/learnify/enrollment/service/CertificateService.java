package com.learnify.enrollment.service;

import com.learnify.common.security.AuthUser;
import com.learnify.common.web.ApiException;
import com.learnify.enrollment.domain.Certificate;
import com.learnify.enrollment.domain.CertificateRepository;
import com.learnify.enrollment.web.EnrollmentDtos.CertificateVerification;
import com.learnify.enrollment.web.EnrollmentDtos.CertificateView;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class CertificateService {

    private final CertificateRepository certificates;
    private final CertificatePdfRenderer renderer;

    public List<CertificateView> mine(AuthUser user) {
        return certificates.findByStudentIdOrderByIssuedAtDesc(user.id()).stream().map(CertificateService::view).toList();
    }

    /** A student's certificates, for the admin who prepares their recommendation letter. */
    public List<CertificateView> ofStudent(UUID studentId) {
        return certificates.findByStudentIdOrderByIssuedAtDesc(studentId).stream().map(CertificateService::view).toList();
    }

    public CertificateView get(AuthUser user, UUID id) {
        return view(requireReadable(user, id));
    }

    public byte[] pdf(AuthUser user, UUID id) {
        return renderer.render(requireReadable(user, id));
    }

    public String fileName(AuthUser user, UUID id) {
        return "learnify-certificate-" + requireReadable(user, id).getCertificateNumber() + ".pdf";
    }

    /** Public check that a certificate number is genuine. */
    public CertificateVerification verify(String number) {
        Certificate certificate = certificates.findByCertificateNumber(number.trim().toUpperCase(Locale.ROOT))
                .orElseThrow(() -> ApiException.notFound("No certificate has this number"));
        return new CertificateVerification(true, certificate.getCertificateNumber(), certificate.getStudentName(),
                certificate.getCourseTitle(), certificate.getIssuedAt());
    }

    private Certificate requireReadable(AuthUser user, UUID id) {
        Certificate certificate = certificates.findById(id).orElseThrow(() -> ApiException.notFound("Certificate not found"));
        if (!user.isAdmin() && !certificate.getStudentId().equals(user.id())) {
            throw ApiException.notFound("Certificate not found");
        }
        return certificate;
    }

    private static CertificateView view(Certificate c) {
        return new CertificateView(c.getId(), c.getCertificateNumber(), c.getStudentId(), c.getStudentName(),
                c.getCourseId(), c.getCourseTitle(), c.getTeacherName(), c.getIssuedAt());
    }
}
