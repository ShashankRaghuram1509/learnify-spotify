package com.learnify.enrollment.web;

import com.learnify.common.security.AuthUser;
import com.learnify.enrollment.service.CertificateService;
import com.learnify.enrollment.web.EnrollmentDtos.CertificateVerification;
import com.learnify.enrollment.web.EnrollmentDtos.CertificateView;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/certificates")
@RequiredArgsConstructor
public class CertificateController {

    private final CertificateService certificateService;

    @GetMapping("/me")
    public List<CertificateView> mine(AuthUser user) {
        return certificateService.mine(user);
    }

    @GetMapping("/students/{studentId}")
    @PreAuthorize("hasRole('admin')")
    public List<CertificateView> ofStudent(@PathVariable UUID studentId) {
        return certificateService.ofStudent(studentId);
    }

    @GetMapping("/{id}")
    public CertificateView get(AuthUser user, @PathVariable UUID id) {
        return certificateService.get(user, id);
    }

    @GetMapping("/{id}/pdf")
    public ResponseEntity<byte[]> pdf(AuthUser user, @PathVariable UUID id) {
        byte[] pdf = certificateService.pdf(user, id);
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename(certificateService.fileName(user, id)).build().toString())
                .body(pdf);
    }

    /** Public: anyone can check that a certificate number is genuine. */
    @GetMapping("/verify/{number}")
    public CertificateVerification verify(@PathVariable String number) {
        return certificateService.verify(number);
    }
}
