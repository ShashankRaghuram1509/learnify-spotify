package com.learnify.common.client;

import com.learnify.common.client.UserClient.SubscriptionStatus;
import java.util.Set;

/**
 * What each subscription plan unlocks, matching the feature lists shown on the plans page.
 */
public final class PlanFeatures {

    /** Instructor chat, video calls and the AI assistant. */
    private static final Set<String> PREMIUM_SUPPORT = Set.of("Premium", "Premium Pro");

    private PlanFeatures() {
    }

    public static boolean includesPremiumSupport(SubscriptionStatus subscription) {
        return subscription != null && subscription.active() && subscription.tier() != null
                && PREMIUM_SUPPORT.contains(subscription.tier());
    }
}
