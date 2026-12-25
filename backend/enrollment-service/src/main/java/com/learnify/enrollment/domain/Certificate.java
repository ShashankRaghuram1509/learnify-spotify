package com.learnify.enrollment.domain;

import com.learnify.common.persistence.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Entity
@Table(name = "certificates")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Certificate extends BaseEntity {

    @Column(name = "enrollment_id", nullable = false, unique = true)
    private UUID enrollmentId;

    @Column(name = "certificate_number", nullable = false, unique = true, length = 40)
    private String certificateNumber;

    @Column(name = "student_id", nullable = false)
    private UUID studentId;

    @Column(name = "student_name", nullable = false, length = 200)
    private String studentName;

    @Column(name = "course_id", nullable = false)
    private UUID courseId;

    @Column(name = "course_title", nullable = false, length = 200)
    private String courseTitle;

    @Column(name = "teacher_name", length = 200)
    private String teacherName;

    @Column(name = "issued_at", nullable = false)
    private Instant issuedAt;

    public Certificate(Enrollment enrollment, String certificateNumber, Instant issuedAt) {
        this.enrollmentId = enrollment.getId();
        this.certificateNumber = certificateNumber;
        this.studentId = enrollment.getStudentId();
        this.studentName = enrollment.getStudentName() == null ? "Learnify student" : enrollment.getStudentName();
        this.courseId = enrollment.getCourseId();
        this.courseTitle = enrollment.getCourseTitle();
        this.teacherName = enrollment.getTeacherName();
        this.issuedAt = issuedAt;
    }
}
