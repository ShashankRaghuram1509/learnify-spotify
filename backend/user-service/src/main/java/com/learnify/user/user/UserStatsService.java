package com.learnify.user.user;

import com.learnify.user.user.UserDtos.DaySignups;
import com.learnify.user.user.UserDtos.UserStats;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class UserStatsService {

    private final JdbcClient jdbc;

    /** Days are counted in Indian time. */
    public UserStats stats(int days) {
        Map<String, Long> roles = count("SELECT r.role, COUNT(*) FROM user_roles r JOIN users u ON u.id = r.user_id "
                + "WHERE u.deleted_at IS NULL GROUP BY r.role");
        Map<String, Long> plans = count("""
                SELECT subscription_tier, COUNT(*) FROM users WHERE subscription_tier IS NOT NULL AND deleted_at IS NULL
                AND (subscription_expires_at IS NULL OR subscription_expires_at > now()) GROUP BY subscription_tier""");
        List<DaySignups> perDay = jdbc.sql("""
                SELECT to_char(d.day, 'YYYY-MM-DD') AS day, COUNT(u.id) AS signups
                FROM generate_series((now() AT TIME ZONE 'Asia/Kolkata')::date - (:days - 1),
                                     (now() AT TIME ZONE 'Asia/Kolkata')::date, interval '1 day') AS d(day)
                LEFT JOIN users u ON (u.created_at AT TIME ZONE 'Asia/Kolkata')::date = d.day::date
                GROUP BY d.day ORDER BY d.day""").param("days", days)
                .query((rs, row) -> new DaySignups(rs.getString("day"), rs.getLong("signups"))).list();
        return new UserStats(
                jdbc.sql("SELECT COUNT(*) FROM users WHERE deleted_at IS NULL").query(Long.class).single(),
                roles.getOrDefault("student", 0L), roles.getOrDefault("teacher", 0L), roles.getOrDefault("admin", 0L),
                jdbc.sql("SELECT COUNT(*) FROM users WHERE NOT enabled AND deleted_at IS NULL").query(Long.class).single(),
                plans, perDay);
    }

    private Map<String, Long> count(String sql) {
        Map<String, Long> result = new TreeMap<>();
        jdbc.sql(sql).query((rs, row) -> Map.entry(rs.getString(1), rs.getLong(2))).list()
                .forEach(e -> result.put(e.getKey(), e.getValue()));
        return result;
    }
}
