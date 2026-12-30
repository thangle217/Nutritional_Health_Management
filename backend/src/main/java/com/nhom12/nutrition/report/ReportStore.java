package com.nhom12.nutrition.report;

import java.sql.Date;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class ReportStore {

    private final JdbcTemplate jdbc;

    public ReportStore(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /**
     * Report 1: Daily journal compliance, preserving the doctor assigned at the time of journal_date.
     */
    public List<Map<String, Object>> report1JournalCompliance(LocalDate from, LocalDate to, UUID doctorFilter) {
        StringBuilder sql = new StringBuilder("""
                SELECT dj.journal_date,
                       u_pat.full_name AS patient_name,
                       COALESCE(u_doc.full_name, 'Chưa phân công') AS doctor_at_time,
                       dj.state,
                       CASE WHEN EXISTS (
                           SELECT 1 FROM nutrition.tracking_pause tp
                           WHERE tp.patient_id = dj.patient_id
                             AND tp.status = 'APPROVED'
                             AND tp.start_date <= dj.journal_date
                             AND tp.end_date >= dj.journal_date
                       ) THEN 'Có' ELSE 'Không' END AS paused_day,
                       dns.total_kcal,
                       COALESCE(dns.water_ml, 0) AS water_ml
                FROM nutrition.daily_journal dj
                JOIN nutrition.app_user u_pat ON u_pat.id = dj.patient_id
                LEFT JOIN nutrition.daily_nutrition_summary dns
                       ON dns.patient_id = dj.patient_id AND dns.journal_date = dj.journal_date
                LEFT JOIN LATERAL (
                    SELECT a.doctor_id
                    FROM nutrition.assignment a
                    WHERE a.patient_id = dj.patient_id
                      AND a.started_at::date <= dj.journal_date
                      AND (a.ended_at IS NULL OR a.ended_at::date >= dj.journal_date)
                    ORDER BY a.started_at DESC LIMIT 1
                ) hist ON true
                LEFT JOIN nutrition.app_user u_doc ON u_doc.id = hist.doctor_id
                WHERE dj.journal_date BETWEEN ? AND ?
                """);
        List<Object> params = new ArrayList<>(List.of(Date.valueOf(from), Date.valueOf(to)));
        if (doctorFilter != null) {
            sql.append(" AND hist.doctor_id = ?");
            params.add(doctorFilter);
        }
        sql.append(" ORDER BY dj.journal_date DESC, u_pat.full_name ASC");
        return queryMaps(sql.toString(), params.toArray());
    }

    /**
     * Report 2: Calorie assessments & Yellow calorie alerts (doctor attributed at assessment time).
     */
    public List<Map<String, Object>> report2CalorieYellow(LocalDate from, LocalDate to, UUID doctorFilter) {
        StringBuilder sql = new StringBuilder("""
                SELECT ca.journal_date,
                       u_pat.full_name AS patient_name,
                       COALESCE(u_doc.full_name, 'Chưa phân công') AS doctor_at_time,
                       ca.state,
                       ca.actual_kcal,
                       ca.target_kcal,
                       ca.deviation_percent
                FROM nutrition.calorie_assessment ca
                JOIN nutrition.app_user u_pat ON u_pat.id = ca.patient_id
                LEFT JOIN LATERAL (
                    SELECT a.doctor_id
                    FROM nutrition.assignment a
                    WHERE a.patient_id = ca.patient_id
                      AND a.started_at <= ca.assessed_at
                      AND (a.ended_at IS NULL OR a.ended_at >= ca.assessed_at)
                    ORDER BY a.started_at DESC LIMIT 1
                ) hist ON true
                LEFT JOIN nutrition.app_user u_doc ON u_doc.id = hist.doctor_id
                WHERE ca.journal_date BETWEEN ? AND ?
                """);
        List<Object> params = new ArrayList<>(List.of(Date.valueOf(from), Date.valueOf(to)));
        if (doctorFilter != null) {
            sql.append(" AND hist.doctor_id = ?");
            params.add(doctorFilter);
        }
        sql.append(" ORDER BY ca.journal_date DESC, ca.assessed_at DESC");
        return queryMaps(sql.toString(), params.toArray());
    }

    /**
     * Report 3: Red vital alerts & SLA (60m acknowledge / 2h resolve), preserving assignment doctor at alert time.
     */
    public List<Map<String, Object>> report3RedAlertSla(Instant from, Instant to, UUID doctorFilter) {
        StringBuilder sql = new StringBuilder("""
                SELECT al.occurred_at,
                       u_pat.full_name AS patient_name,
                       COALESCE(u_doc.full_name, 'Chưa phân công') AS doctor_at_time,
                       al.status,
                       al.acknowledged_at,
                       al.resolved_at,
                       CASE
                           WHEN al.acknowledged_at IS NOT NULL THEN (al.acknowledged_at <= al.acknowledge_due_at)
                           WHEN now() > al.acknowledge_due_at THEN false
                           ELSE NULL
                       END AS ack_sla_met,
                       CASE
                           WHEN al.resolved_at IS NOT NULL THEN (al.resolved_at <= al.resolve_due_at)
                           WHEN now() > al.resolve_due_at THEN false
                           ELSE NULL
                       END AS resolve_sla_met
                FROM nutrition.alert al
                JOIN nutrition.app_user u_pat ON u_pat.id = al.patient_id
                LEFT JOIN nutrition.assignment a ON a.id = al.assignment_id
                LEFT JOIN nutrition.app_user u_doc ON u_doc.id = a.doctor_id
                WHERE al.type = 'RED_VITAL'
                  AND al.occurred_at BETWEEN ? AND ?
                """);
        List<Object> params = new ArrayList<>(List.of(Timestamp.from(from), Timestamp.from(to)));
        if (doctorFilter != null) {
            sql.append(" AND a.doctor_id = ?");
            params.add(doctorFilter);
        }
        sql.append(" ORDER BY al.occurred_at DESC");
        return queryMaps(sql.toString(), params.toArray());
    }

    /**
     * Report 4: Doctor tracking load (x/30 active slots + other assigned cases).
     */
    public List<Map<String, Object>> report4DoctorLoad(UUID doctorFilter) {
        StringBuilder sql = new StringBuilder("""
                SELECT u.full_name AS doctor_name,
                       u.email AS doctor_email,
                       dtl.tracking_count,
                       dtl.other_assigned_count,
                       (30 - dtl.tracking_count) AS remaining_slots
                FROM nutrition.doctor_tracking_load dtl
                JOIN nutrition.app_user u ON u.id = dtl.doctor_id
                WHERE ((u.role = 'DOCTOR' AND u.status = 'ACTIVE') OR dtl.tracking_count > 0 OR dtl.other_assigned_count > 0)
                """);
        List<Object> params = new ArrayList<>();
        if (doctorFilter != null) {
            sql.append(" AND dtl.doctor_id = ?");
            params.add(doctorFilter);
        }
        sql.append(" ORDER BY dtl.tracking_count DESC, u.full_name ASC");
        return queryMaps(sql.toString(), params.toArray());
    }

    /**
     * Report 5: Journal correction requests after 48h window.
     */
    public List<Map<String, Object>> report5CorrectionRequests(LocalDate from, LocalDate to, UUID doctorFilter) {
        StringBuilder sql = new StringBuilder("""
                SELECT r.journal_date,
                       u_pat.full_name AS patient_name,
                       COALESCE(u_rev.full_name, u_doc.full_name, 'Chưa phân công') AS doctor_at_time,
                       r.status,
                       r.patient_reason,
                       r.reviewed_at
                FROM nutrition.journal_correction_request r
                JOIN nutrition.app_user u_pat ON u_pat.id = r.patient_id
                LEFT JOIN nutrition.app_user u_rev ON u_rev.id = r.reviewed_by
                LEFT JOIN LATERAL (
                    SELECT a.doctor_id
                    FROM nutrition.assignment a
                    WHERE a.patient_id = r.patient_id
                      AND a.started_at <= r.created_at
                      AND (a.ended_at IS NULL OR a.ended_at >= r.created_at)
                    ORDER BY a.started_at DESC LIMIT 1
                ) hist ON true
                LEFT JOIN nutrition.app_user u_doc ON u_doc.id = hist.doctor_id
                WHERE r.journal_date BETWEEN ? AND ?
                """);
        List<Object> params = new ArrayList<>(List.of(Date.valueOf(from), Date.valueOf(to)));
        if (doctorFilter != null) {
            sql.append(" AND COALESCE(r.reviewed_by, hist.doctor_id) = ?");
            params.add(doctorFilter);
        }
        sql.append(" ORDER BY r.created_at DESC");
        return queryMaps(sql.toString(), params.toArray());
    }

    /**
     * Report 6: Automated follow-up events (BR-06 missed data / auto-suspended & BR-07 prescription due).
     */
    public List<Map<String, Object>> report6FollowUpEvents(LocalDate from, LocalDate to, UUID doctorFilter) {
        StringBuilder sql = new StringBuilder("""
                SELECT f.event_date,
                       u_pat.full_name AS patient_name,
                       COALESCE(u_doc.full_name, 'Chưa phân công') AS doctor_at_time,
                       f.event_type,
                       f.state,
                       f.raised_at
                FROM nutrition.follow_up_event f
                JOIN nutrition.app_user u_pat ON u_pat.id = f.patient_id
                LEFT JOIN nutrition.assignment a ON a.id = f.assignment_id
                LEFT JOIN nutrition.app_user u_doc ON u_doc.id = a.doctor_id
                WHERE f.event_date BETWEEN ? AND ?
                """);
        List<Object> params = new ArrayList<>(List.of(Date.valueOf(from), Date.valueOf(to)));
        if (doctorFilter != null) {
            sql.append(" AND a.doctor_id = ?");
            params.add(doctorFilter);
        }
        sql.append(" ORDER BY f.raised_at DESC");
        return queryMaps(sql.toString(), params.toArray());
    }

    /**
     * Report 7: Administrative operations & non-clinical audit summary (ADMIN only).
     */
    public List<Map<String, Object>> report7AdminOperations(Instant from, Instant to) {
        return queryMaps("""
                SELECT o.id AS run_id,
                       o.task_code,
                       o.status,
                       o.started_at,
                       o.finished_at
                FROM nutrition.operation_run o
                WHERE o.started_at BETWEEN ? AND ?
                ORDER BY o.started_at DESC
                """, Timestamp.from(from), Timestamp.from(to));
    }

    public void recordExportAudit(UUID actorId, int reportId, String format) {
        jdbc.update("""
                INSERT INTO nutrition.audit_event (actor_id, action, object_type, reason, metadata)
                VALUES (?, ?, 'report', ?, ?::jsonb)
                """, actorId, "REPORT_EXPORT_" + format, "Xuất báo cáo #" + reportId,
                "{\"reportId\":" + reportId + ",\"format\":\"" + format + "\"}");
    }

    private List<Map<String, Object>> queryMaps(String sql, Object... args) {
        return jdbc.query(sql, (rs, rowNum) -> {
            var meta = rs.getMetaData();
            int count = meta.getColumnCount();
            Map<String, Object> row = new LinkedHashMap<>();
            for (int i = 1; i <= count; i++) {
                Object val = rs.getObject(i);
                if (val instanceof Timestamp ts) {
                    val = ts.toInstant().toString();
                } else if (val instanceof Date d) {
                    val = d.toLocalDate().toString();
                }
                row.put(meta.getColumnLabel(i), val);
            }
            return row;
        }, args);
    }
}
