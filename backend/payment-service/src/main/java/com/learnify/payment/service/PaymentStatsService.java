package com.learnify.payment.service;

import com.learnify.payment.config.PaymentProperties;
import com.learnify.payment.web.PaymentDtos.CourseSales;
import com.learnify.payment.web.PaymentDtos.DayRevenue;
import com.learnify.payment.web.PaymentDtos.RevenueStats;
import com.learnify.payment.web.PaymentDtos.Sales;
import com.learnify.payment.web.PaymentDtos.TeacherRevenue;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class PaymentStatsService {

    private final JdbcClient jdbc;
    private final PaymentProperties properties;

    /** Revenue per day (Indian time) split into plans and courses, and the best sellers. */
    public RevenueStats stats(int days) {
        List<DayRevenue> perDay = jdbc.sql("""
                SELECT to_char(d.day, 'YYYY-MM-DD') AS day,
                       COALESCE(SUM(p.amount) FILTER (WHERE p.plan_name IS NOT NULL), 0) AS plans,
                       COALESCE(SUM(p.amount) FILTER (WHERE p.course_id IS NOT NULL), 0) AS courses,
                       COUNT(p.id) AS payments
                FROM generate_series((now() AT TIME ZONE 'Asia/Kolkata')::date - (:days - 1),
                                     (now() AT TIME ZONE 'Asia/Kolkata')::date, interval '1 day') AS d(day)
                LEFT JOIN payments p ON p.status = 'completed' AND NOT p.duplicate
                                    AND (p.completed_at AT TIME ZONE 'Asia/Kolkata')::date = d.day::date
                GROUP BY d.day ORDER BY d.day""").param("days", days)
                .query((rs, row) -> new DayRevenue(rs.getString("day"), rs.getBigDecimal("plans"), rs.getBigDecimal("courses"),
                        rs.getLong("payments"))).list();
        return new RevenueStats(properties.getCurrency(), perDay,
                sales("SELECT plan_name AS name, COUNT(*) AS sales, SUM(amount) AS revenue FROM payments WHERE status = 'completed' "
                        + "AND plan_name IS NOT NULL GROUP BY plan_name ORDER BY revenue DESC"),
                sales("SELECT MAX(course_title) AS name, COUNT(*) AS sales, SUM(amount) AS revenue FROM payments WHERE "
                        + "status = 'completed' AND NOT duplicate AND course_id IS NOT NULL GROUP BY course_id ORDER BY revenue DESC LIMIT 10"));
    }

    private List<Sales> sales(String sql) {
        return jdbc.sql(sql).query((rs, row) -> new Sales(rs.getString("name"), rs.getLong("sales"), rs.getBigDecimal("revenue"))).list();
    }

    /** What students paid for the teacher's courses. Plan subscriptions are not split between teachers. */
    public TeacherRevenue teacherRevenue(UUID teacherId) {
        List<CourseSales> courses = jdbc.sql("""
                SELECT course_id, MAX(course_title) AS title, COUNT(*) AS sales, SUM(amount) AS revenue,
                       COALESCE(SUM(amount) FILTER (WHERE completed_at >= now() - interval '30 days'), 0) AS recent
                FROM payments WHERE teacher_id = :teacherId AND status = 'completed' AND NOT duplicate
                GROUP BY course_id ORDER BY revenue DESC""").param("teacherId", teacherId)
                .query((rs, row) -> new CourseSales(rs.getObject("course_id", UUID.class), rs.getString("title"), rs.getLong("sales"),
                        rs.getBigDecimal("revenue"), rs.getBigDecimal("recent"))).list();
        return new TeacherRevenue(properties.getCurrency(),
                courses.stream().map(CourseSales::revenue).reduce(BigDecimal.ZERO, BigDecimal::add),
                courses.stream().map(CourseSales::last30Days).reduce(BigDecimal.ZERO, BigDecimal::add), courses);
    }
}
