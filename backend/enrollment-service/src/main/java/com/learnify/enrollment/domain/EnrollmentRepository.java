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

    /** A purchase outlasts any plan, so buying a course the student first took on a plan makes the access permanent. */
    @Modifying
    @Query("UPDATE Enrollment e SET e.source = 'purchase' WHERE e.studentId = :studentId AND e.courseId = :courseId AND e.source = 'subscription'")
    int upgradeToPurchase(@Param("studentId") UUID studentId, @Param("courseId") UUID courseId);

    /** After a refund the course needs an active plan again. The student's progress stays. */
    @Modifying
    @Query("UPDATE Enrollment e SET e.source = 'subscription' WHERE e.studentId = :studentId AND e.courseId = :courseId AND e.source = 'purchase'")
    int downgradeRefunded(@Param("studentId") UUID studentId, @Param("courseId") UUID courseId);

    List<Enrollment> findByCourseIdInOrderByCreatedAtAsc(Collection<UUID> courseIds);

    @Query(value = """
            SELECT COUNT(*) AS "enrollments", COUNT(DISTINCT student_id) AS "students", COUNT(completed_at) AS "completions",
                   COALESCE(AVG(LEAST(100, progress + test_progress_bonus)), 0)::float8 AS "averageProgress",
                   COALESCE(SUM(video_minutes_watched), 0) AS "minutesWatched"
            FROM enrollments""", nativeQuery = true)
    Totals totals();

    @Query(value = """
            SELECT to_char(d.day, 'YYYY-MM-DD') AS "day",
                   (SELECT COUNT(*) FROM enrollments e WHERE (e.created_at AT TIME ZONE 'Asia/Kolkata')::date = d.day) AS "enrollments",
                   (SELECT COUNT(*) FROM enrollments e WHERE (e.completed_at AT TIME ZONE 'Asia/Kolkata')::date = d.day) AS "completions"
            FROM (SELECT generate_series((now() AT TIME ZONE 'Asia/Kolkata')::date - (:days - 1),
                                         (now() AT TIME ZONE 'Asia/Kolkata')::date, interval '1 day')::date AS day) d
            ORDER BY d.day""", nativeQuery = true)
    List<DayCount> perDay(@Param("days") int days);

    @Query(value = """
            SELECT course_id AS "courseId", MAX(course_title) AS "courseTitle", COUNT(*) AS "students",
                   COUNT(completed_at) AS "completed",
                   COALESCE(AVG(LEAST(100, progress + test_progress_bonus)), 0)::float8 AS "averageProgress"
            FROM enrollments GROUP BY course_id ORDER BY COUNT(*) DESC, MAX(course_title) LIMIT 10""", nativeQuery = true)
    List<TopCourse> topCourses();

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

    interface Totals {
        long getEnrollments();

        long getStudents();

        long getCompletions();

        double getAverageProgress();

        long getMinutesWatched();
    }

    interface DayCount {
        String getDay();

        long getEnrollments();

        long getCompletions();
    }

    interface TopCourse {
        UUID getCourseId();

        String getCourseTitle();

        long getStudents();

        long getCompleted();

        double getAverageProgress();
    }

    interface CourseStats {
        UUID getCourseId();

        long getStudents();

        long getCompleted();

        double getAverageProgress();
    }
}
