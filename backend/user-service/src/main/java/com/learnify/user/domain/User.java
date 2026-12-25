package com.learnify.user.domain;

import com.learnify.common.persistence.BaseEntity;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Getter
@Setter
@Entity
@Table(name = "users")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class User extends BaseEntity {

    @Column(nullable = false, length = 320)
    private String email;

    @Column(name = "password_hash", nullable = false, length = 100)
    private String passwordHash;

    @Column(name = "full_name", length = 200)
    private String fullName;

    private String phone;

    @Column(name = "avatar_url")
    private String avatarUrl;

    private String college;

    private String address;

    @Column(name = "experience_level")
    private String experienceLevel;

    @JdbcTypeCode(SqlTypes.ARRAY)
    @Column(name = "interests", columnDefinition = "text[]")
    private List<String> interests = new ArrayList<>();

    @Column(name = "linkedin_url")
    private String linkedinUrl;

    @Column(name = "resume_url")
    private String resumeUrl;

    @Column(name = "resume_text")
    private String resumeText;

    @Column(name = "subscription_tier")
    private String subscriptionTier;

    @Column(name = "subscription_expires_at")
    private Instant subscriptionExpiresAt;

    @Column(nullable = false)
    private boolean enabled = true;

    @Column(name = "deleted_at")
    private Instant deletedAt;

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "user_roles", joinColumns = @JoinColumn(name = "user_id"))
    @Column(name = "role", nullable = false, length = 20)
    private Set<String> roles = new HashSet<>();

    public User(String email, String passwordHash, String fullName, Set<String> roles) {
        this.email = email;
        this.passwordHash = passwordHash;
        this.fullName = fullName;
        this.roles = new HashSet<>(roles);
    }

    /** Gives a seed user a well-known id. Only valid before the first save. */
    public User withFixedId(UUID id) {
        assignId(id);
        return this;
    }

    /** Closes the account and removes everything personal. The id stays, because other records refer to it. */
    public void erase() {
        deletedAt = Instant.now();
        enabled = false;
        email = "deleted-" + getId() + "@deleted.invalid";
        passwordHash = "{noop}";
        fullName = "Former user";
        phone = null;
        avatarUrl = null;
        college = null;
        address = null;
        experienceLevel = null;
        interests = new ArrayList<>();
        linkedinUrl = null;
        resumeUrl = null;
        resumeText = null;
        subscriptionTier = null;
        subscriptionExpiresAt = null;
        roles.clear();
    }

    public String displayName() {
        return fullName == null || fullName.isBlank() ? email : fullName;
    }

    public List<String> sortedRoles() {
        return roles.stream().sorted().toList();
    }

    public boolean hasActiveSubscription(Instant now) {
        return subscriptionTier != null && (subscriptionExpiresAt == null || subscriptionExpiresAt.isAfter(now));
    }
}
