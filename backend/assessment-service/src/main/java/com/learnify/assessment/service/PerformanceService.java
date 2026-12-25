package com.learnify.assessment.service;

import com.learnify.assessment.web.AssessmentDtos.GradePoint;
import com.learnify.assessment.web.AssessmentDtos.MyPerformance;
import com.learnify.assessment.web.AssessmentDtos.PlatformAssessmentStats;
import com.learnify.assessment.web.AssessmentDtos.StudentPerformance;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Results across assignments and tests, for students, teachers and the admin console. */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class PerformanceService {

    private final JdbcClient jdbc;

    /** How each student is doing in the teacher's assignments and tests. */
    public List<StudentPerformance> ofTeacher(UUID teacherId) {
        return jdbc.sql("""
                SELECT s.student_id, MAX(s.student_name) AS student_name,
                       COUNT(*) FILTER (WHERE s.status <> 'in_progress') AS submitted,
                       COUNT(*) FILTER (WHERE s.status = 'graded') AS graded,
                       AVG(s.marks_obtained * 100.0 / a.total_marks) FILTER (WHERE s.status = 'graded') AS average,
                       COUNT(*) FILTER (WHERE a.type = 'test') AS attempts,
                       COUNT(*) FILTER (WHERE a.type = 'test' AND a.proctoring_enabled AND s.violation_count >= :fail) AS failed,
                       COALESCE(SUM(s.violation_count), 0) AS violations,
                       (SELECT MAX(b.blocked_until) FROM test_blocks b JOIN assignments ba ON ba.id = b.assignment_id
                        WHERE b.student_id = s.student_id AND ba.teacher_id = :teacherId AND b.blocked_until > now()) AS blocked_until
                FROM submissions s JOIN assignments a ON a.id = s.assignment_id
                WHERE a.teacher_id = :teacherId GROUP BY s.student_id ORDER BY MAX(s.student_name)""")
                .param("teacherId", teacherId).param("fail", SubmissionService.FAIL_THRESHOLD)
                .query((rs, row) -> new StudentPerformance(rs.getObject("student_id", UUID.class), rs.getString("student_name"),
                        rs.getLong("submitted"), rs.getLong("graded"), percent(rs.getBigDecimal("average")), rs.getLong("attempts"),
                        rs.getLong("failed"), rs.getLong("violations"), instant(rs, "blocked_until"))).list();
    }

    /** The student's own totals and their latest 20 grades, oldest first so they can be drawn as a line. */
    public MyPerformance mine(UUID studentId) {
        List<GradePoint> grades = jdbc.sql("""
                SELECT * FROM (
                    SELECT a.id, a.title, a.type, a.course_title, s.marks_obtained, a.total_marks, s.graded_at
                    FROM submissions s JOIN assignments a ON a.id = s.assignment_id
                    WHERE s.student_id = :studentId AND s.status = 'graded' ORDER BY s.graded_at DESC LIMIT 20) latest
                ORDER BY graded_at""").param("studentId", studentId)
                .query((rs, row) -> new GradePoint(rs.getObject("id", UUID.class), rs.getString("title"), rs.getString("type"),
                        rs.getString("course_title"), rs.getInt("marks_obtained"), rs.getInt("total_marks"), instant(rs, "graded_at")))
                .list();
        return jdbc.sql("""
                SELECT COUNT(*) FILTER (WHERE s.status <> 'in_progress') AS submitted,
                       COUNT(*) FILTER (WHERE s.status = 'graded') AS graded,
                       AVG(s.marks_obtained * 100.0 / a.total_marks) FILTER (WHERE s.status = 'graded') AS average,
                       COUNT(*) FILTER (WHERE a.type = 'test' AND s.status <> 'in_progress') AS tests
                FROM submissions s JOIN assignments a ON a.id = s.assignment_id WHERE s.student_id = :studentId""")
                .param("studentId", studentId)
                .query((rs, row) -> new MyPerformance(rs.getLong("submitted"), rs.getLong("graded"),
                        percent(rs.getBigDecimal("average")), rs.getLong("tests"), grades)).single();
    }

    public PlatformAssessmentStats platform() {
        return jdbc.sql("""
                SELECT (SELECT COUNT(*) FROM assignments WHERE type = 'assignment') AS assignments,
                       (SELECT COUNT(*) FROM assignments WHERE type = 'test') AS tests,
                       COUNT(*) FILTER (WHERE s.status <> 'in_progress') AS submissions,
                       COUNT(*) FILTER (WHERE s.status = 'submitted') AS waiting,
                       AVG(s.marks_obtained * 100.0 / a.total_marks) FILTER (WHERE s.status = 'graded') AS average,
                       (SELECT COUNT(*) FROM test_blocks WHERE blocked_until > now()) AS blocked
                FROM submissions s JOIN assignments a ON a.id = s.assignment_id""")
                .query((rs, row) -> new PlatformAssessmentStats(rs.getLong("assignments"), rs.getLong("tests"), rs.getLong("submissions"),
                        rs.getLong("waiting"), percent(rs.getBigDecimal("average")), rs.getLong("blocked"))).single();
    }

    private static Double percent(BigDecimal value) {
        return value == null ? null : value.setScale(1, RoundingMode.HALF_UP).doubleValue();
    }

    private static Instant instant(ResultSet rs, String column) throws SQLException {
        Timestamp value = rs.getTimestamp(column);
        return value == null ? null : value.toInstant();
    }
}
