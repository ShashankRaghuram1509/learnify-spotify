package com.learnify.placement.service;

import com.learnify.placement.web.PlacementDtos.PlacementStats;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class PlacementStatsService {

    private final JdbcClient jdbc;

    public PlacementStats stats() {
        return jdbc.sql("""
                SELECT (SELECT COUNT(*) FROM companies) AS companies,
                       (SELECT COUNT(*) FROM companies WHERE mou_signed_on IS NOT NULL) AS partners,
                       (SELECT COUNT(*) FROM jobs WHERE status = 'active'
                          AND (apply_by IS NULL OR apply_by >= (now() AT TIME ZONE 'Asia/Kolkata')::date)) AS open_jobs,
                       COUNT(*) FILTER (WHERE status <> 'withdrawn') AS applications,
                       COUNT(*) FILTER (WHERE status = 'pending') AS pending,
                       COUNT(*) FILTER (WHERE status = 'shortlisted') AS shortlisted,
                       COUNT(*) FILTER (WHERE status = 'selected') AS selected,
                       COUNT(*) FILTER (WHERE status = 'rejected') AS rejected
                FROM applications""").query((rs, row) -> new PlacementStats(rs.getLong("companies"), rs.getLong("partners"),
                rs.getLong("open_jobs"), rs.getLong("applications"), rs.getLong("pending"), rs.getLong("shortlisted"),
                rs.getLong("selected"), rs.getLong("rejected"))).single();
    }
}
