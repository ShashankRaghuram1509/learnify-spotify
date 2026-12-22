package com.learnify.payment.web;

import com.learnify.common.web.ApiException;
import com.learnify.common.web.PageResponse;
import com.learnify.payment.service.PaymentService;
import com.learnify.payment.web.PaymentDtos.PaymentView;
import com.learnify.payment.web.PaymentDtos.RevenueSummary;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin/payments")
@RequiredArgsConstructor
@PreAuthorize("hasRole('admin')")
public class AdminPaymentController {

    private static final Set<String> STATUSES = Set.of("created", "completed", "failed");

    private final PaymentService paymentService;

    @GetMapping
    public PageResponse<PaymentView> list(@RequestParam(required = false) String status,
                                          @RequestParam(defaultValue = "0") int page,
                                          @RequestParam(defaultValue = "20") int size) {
        if (status != null && !status.isBlank() && !STATUSES.contains(status)) {
            throw ApiException.badRequest("status must be created, completed or failed");
        }
        return paymentService.all(status, PageRequest.of(Math.max(page, 0), Math.max(1, Math.min(size, 100)),
                Sort.by(Sort.Direction.DESC, "createdAt")));
    }

    @GetMapping("/summary")
    public RevenueSummary summary() {
        return paymentService.summary();
    }
}
