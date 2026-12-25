package com.learnify.placement.domain;

import com.learnify.common.persistence.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Getter
@Setter
@Entity
@Table(name = "jobs")
@NoArgsConstructor
public class Job extends BaseEntity {

    public static final String ACTIVE = "active";
    public static final String CLOSED = "closed";

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @Column(nullable = false, length = 200)
    private String title;

    private String description;

    @Column(length = 200)
    private String location;

    /** full_time, part_time, internship or contract. */
    @Column(name = "employment_type", nullable = false, length = 20)
    private String employmentType;

    /** entry, mid or senior. */
    @Column(name = "experience_level", nullable = false, length = 20)
    private String experienceLevel;

    /** Yearly salary in rupees (monthly stipend for an internship). */
    @Column(name = "salary_min", precision = 12, scale = 2)
    private BigDecimal salaryMin;

    @Column(name = "salary_max", precision = 12, scale = 2)
    private BigDecimal salaryMax;

    @JdbcTypeCode(SqlTypes.ARRAY)
    @Column(name = "skills", columnDefinition = "text[]")
    private List<String> skills = new ArrayList<>();

    @Column(name = "apply_by")
    private LocalDate applyBy;

    @Column(nullable = false, length = 20)
    private String status = ACTIVE;

    public boolean isOpen(LocalDate today) {
        return ACTIVE.equals(status) && (applyBy == null || !applyBy.isBefore(today));
    }
}
