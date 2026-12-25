package com.learnify.placement.service;

import com.learnify.common.client.EnrollmentClient;
import com.learnify.common.client.TeachingStudent;
import com.learnify.common.client.UserClient;
import com.learnify.common.security.AuthUser;
import com.learnify.common.web.ApiException;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/** Placements come with every paid plan, as on the plans page of the original app. */
@Component
@RequiredArgsConstructor
public class PlacementAccess {

    private final UserClient userClient;
    private final EnrollmentClient enrollmentClient;

    public void requireMember(AuthUser user) {
        if (user.isAdmin() || user.isTeacher()) {
            return;
        }
        if (!userClient.mySubscription().active()) {
            throw ApiException.paymentRequired("Placement help is part of every Learnify plan. Choose a plan to continue");
        }
    }

    public Set<UUID> studentsOf(AuthUser teacher) {
        return enrollmentClient.teachingStudents().stream().map(TeachingStudent::studentId).collect(Collectors.toSet());
    }
}
