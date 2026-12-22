package com.learnify.enrollment.domain;

import jakarta.persistence.LockModeType;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface EnrollmentRepository extends JpaRepository<Enrollment, UUID> {

    Optional<Enrollment> findByStudentIdAndCourseId(UUID studentId, UUID courseId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT e FROM Enrollment e WHERE e.studentId = :studentId AND e.courseId = :courseId")
    Optional<Enrollment> findForUpdate(@Param("studentId") UUID studentId, @Param("courseId") UUID courseId);

    List<Enrollment> findByStudentIdOrderByCreatedAtDesc(UUID studentId);

    List<Enrollment> findByCourseIdOrderByCreatedAtAsc(UUID courseId);

    /** Creates the enrollment unless the student is already enrolled; returns 1 when a row was inserted. */
    @Modifying
    @Query(value = """
            INSERT INTO enrollments (id, student_id, student_name, course_id, course_title, teacher_name, source,
                                     progress, test_progress_bonus, video_minutes_watched, created_at, updated_at)
            VALUES (:id, :studentId, :studentName, :courseId, :courseTitle, :teacherName, :source, 0, 0, 0, now(), now())
            ON CONFLICT (student_id, course_id) DO NOTHING""", nativeQuery = true)
    int insertIfAbsent(@Param("id") UUID id, @Param("studentId") UUID studentId, @Param("studentName") String studentName,
                       @Param("courseId") UUID courseId, @Param("courseTitle") String courseTitle,
                       @Param("teacherName") String teacherName, @Param("source") String source);

    @Modifying
    @Query(value = """
            UPDATE enrollments SET video_minutes_watched = video_minutes_watched + :minutes, updated_at = now()
            WHERE student_id = :studentId AND course_id = :courseId""", nativeQuery = true)
    int addWatchMinutes(@Param("studentId") UUID studentId, @Param("courseId") UUID courseId, @Param("minutes") int minutes);

    @Query(value = """
            SELECT course_id AS "courseId", COUNT(*) AS "students", COUNT(completed_at) AS "completed",
                   COALESCE(AVG(LEAST(100, progress + test_progress_bonus)), 0)::float8 AS "averageProgress"
            FROM enrollments WHERE course_id IN (:courseIds) GROUP BY course_id""", nativeQuery = true)
    List<CourseStats> statsFor(@Param("courseIds") Collection<UUID> courseIds);

    interface CourseStats {
        UUID getCourseId();

        long getStudents();

        long getCompleted();

        double getAverageProgress();
    }
}
