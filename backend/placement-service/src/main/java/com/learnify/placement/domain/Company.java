package com.learnify.placement.domain;

import com.learnify.common.persistence.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.time.LocalDate;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** A company that hires students. With a signed MOU it is a partner and shown on the public page. */
@Getter
@Setter
@Entity
@Table(name = "companies")
@NoArgsConstructor
public class Company extends BaseEntity {

    @Column(nullable = false, length = 200)
    private String name;

    private String description;

    @Column(length = 100)
    private String industry;

    @Column(length = 200)
    private String location;

    @Column(length = 1000)
    private String website;

    @Column(name = "logo_url", length = 1000)
    private String logoUrl;

    @Column(name = "contact_email", length = 320)
    private String contactEmail;

    @Column(name = "mou_signed_on")
    private LocalDate mouSignedOn;
}
