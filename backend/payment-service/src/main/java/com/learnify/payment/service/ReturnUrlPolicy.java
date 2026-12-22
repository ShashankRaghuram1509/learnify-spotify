package com.learnify.payment.service;

import com.learnify.common.web.ApiException;
import com.learnify.payment.config.PaymentProperties;
import java.net.URI;
import java.net.URISyntaxException;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * Prevents checkout from becoming an open redirect: the return URL must use an allowed app scheme or web origin.
 */
@Component
@RequiredArgsConstructor
public class ReturnUrlPolicy {

    private final PaymentProperties properties;

    public String validate(String returnUrl) {
        if (returnUrl == null || returnUrl.isBlank()) {
            return null;
        }
        String url = returnUrl.trim();
        for (String allowed : properties.getReturnUrlPrefixes()) {
            if (matches(url, allowed.trim())) {
                return url;
            }
        }
        throw ApiException.badRequest("returnUrl is not an allowed app or web address");
    }

    static boolean matches(String url, String allowed) {
        if (allowed.isEmpty()) {
            return false;
        }
        String lowerUrl = url.toLowerCase(Locale.ROOT);
        String lowerAllowed = allowed.toLowerCase(Locale.ROOT);
        if (!lowerAllowed.startsWith("http://") && !lowerAllowed.startsWith("https://")) {
            // An app scheme such as learnify:// or exp://
            return lowerAllowed.endsWith("://") && lowerUrl.startsWith(lowerAllowed);
        }
        try {
            URI candidate = new URI(url);
            URI origin = new URI(allowed);
            if (candidate.getScheme() == null || candidate.getHost() == null || candidate.getUserInfo() != null) {
                return false;
            }
            boolean sameScheme = candidate.getScheme().equalsIgnoreCase(origin.getScheme());
            boolean sameHost = candidate.getHost().equalsIgnoreCase(origin.getHost());
            boolean portOk = origin.getPort() == -1 || origin.getPort() == candidate.getPort();
            return sameScheme && sameHost && portOk;
        } catch (URISyntaxException e) {
            return false;
        }
    }
}
