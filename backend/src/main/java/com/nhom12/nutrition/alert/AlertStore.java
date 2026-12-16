package com.nhom12.nutrition.alert;

import com.nhom12.nutrition.healthmetric.HealthMetricService;
import com.nhom12.nutrition.healthmetric.VitalKind;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

@Repository
public class AlertStore {

    private final JdbcTemplate jdbc;

    public AlertStore(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public boolean isDoctorAssignedToPatient(UUID clinicianId, UUID patientId) {
        return Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS(
                    SELECT 1 FROM nutrition.assignment
                    WHERE doctor_id = ? AND patient_id = ? AND ended_at IS NULL
                )
                """, Boolean.class, clinicianId, patientId));
    }

    public int nextRuleVersion(String code) {
        Integer max = jdbc.queryForObject("""
                SELECT COALESCE(MAX(version_no), 0) FROM nutrition.threshold_rule WHERE code = ?
                """, Integer.class, code);
        return (max == null ? 0 : max) + 1;
    }

    public UUID insertThresholdRule(String code, int versionNo, VitalKind kind, String unit, String contextCode,
                                    UUID patientId, UUID conditionId, Integer conditionPriority,
                                    String status, Instant effectiveFrom, Instant effectiveUntil,
                                    UUID approvedBy, Instant approvedAt,
                                    List<AlertDtos.ThresholdClauseInput> clauses) {
        UUID ruleId = UUID.randomUUID();
        jdbc.update("""
                INSERT INTO nutrition.threshold_rule
                    (id, code, version_no, kind, unit, context_code, patient_id, condition_id,
                     condition_priority, status, effective_from, effective_until, approved_by, approved_at)
                VALUES (?, ?, ?, ?::nutrition.vital_kind, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, ruleId, code, versionNo, kind.name(), unit, contextCode, patientId, conditionId,
                conditionPriority, status, Timestamp.from(effectiveFrom),
                effectiveUntil == null ? null : Timestamp.from(effectiveUntil),
                approvedBy, approvedAt == null ? null : Timestamp.from(approvedAt));

        for (AlertDtos.ThresholdClauseInput c : clauses) {
            jdbc.update("""
                    INSERT INTO nutrition.threshold_clause (id, rule_id, operand, comparison, limit_value)
                    VALUES (?, ?, ?, ?, ?)
                    """, UUID.randomUUID(), ruleId, c.operand(), c.comparison(), c.limitValue());
        }
        return ruleId;
    }

    public int retireThresholdRule(UUID ruleId, UUID clinicianId, Instant now) {
        return jdbc.update("""
                UPDATE nutrition.threshold_rule
                SET status = 'RETIRED',
                    approved_by = COALESCE(approved_by, ?),
                    approved_at = COALESCE(approved_at, ?),
                    effective_until = COALESCE(effective_until, ?)
                WHERE id = ? AND status <> 'RETIRED'
                """, clinicianId, Timestamp.from(now), Timestamp.from(now), ruleId);
    }

    public List<AlertDtos.ThresholdRuleView> listThresholdRules(VitalKind kind, String status) {
        StringBuilder sql = new StringBuilder("""
                SELECT r.id, r.code, r.version_no, r.kind, r.unit, r.context_code,
                       r.patient_id, r.condition_id, r.condition_priority, r.status,
                       r.effective_from, r.effective_until, r.approved_by, r.approved_at,
                       c.id AS clause_id, c.operand, c.comparison, c.limit_value
                FROM nutrition.threshold_rule r
                LEFT JOIN nutrition.threshold_clause c ON c.rule_id = r.id
                WHERE 1=1
                """);
        List<Object> params = new ArrayList<>();
        if (kind != null) {
            sql.append(" AND r.kind = ?::nutrition.vital_kind");
            params.add(kind.name());
        }
        if (status != null && !status.isBlank()) {
            sql.append(" AND r.status = ?");
            params.add(status);
        }
        sql.append(" ORDER BY r.code ASC, r.version_no DESC, c.id ASC");

        Map<UUID, AlertDtos.ThresholdRuleView> rules = new LinkedHashMap<>();
        Map<UUID, List<AlertDtos.ThresholdClauseView>> clauseMap = new LinkedHashMap<>();
        jdbc.query(sql.toString(), rs -> {
            UUID id = rs.getObject("id", UUID.class);
            List<AlertDtos.ThresholdClauseView> list = clauseMap.computeIfAbsent(id, k -> new ArrayList<>());
            UUID clauseId = rs.getObject("clause_id", UUID.class);
            if (clauseId != null) {
                list.add(new AlertDtos.ThresholdClauseView(
                        clauseId, rs.getString("operand"), rs.getString("comparison"), rs.getBigDecimal("limit_value")));
            }
            rules.putIfAbsent(id, new AlertDtos.ThresholdRuleView(
                    id,
                    rs.getString("code"),
                    rs.getInt("version_no"),
                    VitalKind.valueOf(rs.getString("kind")),
                    rs.getString("unit"),
                    rs.getString("context_code"),
                    rs.getObject("patient_id", UUID.class),
                    rs.getObject("condition_id", UUID.class),
                    (Integer) rs.getObject("condition_priority"),
                    rs.getString("status"),
                    instant(rs, "effective_from"),
                    instant(rs, "effective_until"),
                    rs.getObject("approved_by", UUID.class),
                    instant(rs, "approved_at"),
                    list
            ));
        }, params.toArray());
        return new ArrayList<>(rules.values());
    }

    public Optional<AlertDtos.ThresholdRuleView> findThresholdRuleById(UUID ruleId) {
        return listThresholdRules(null, null).stream().filter(r -> r.id().equals(ruleId)).findFirst();
    }

    public List<AlertDtos.AlertView> listAlertsForDoctor(UUID clinicianId, String status, String type, Instant now) {
        StringBuilder sql = new StringBuilder(ALERT_SELECT + """
                JOIN nutrition.assignment a_cur ON a_cur.patient_id = al.patient_id
                     AND a_cur.ended_at IS NULL AND a_cur.doctor_id = ?
                WHERE 1=1
                """);
        List<Object> params = new ArrayList<>();
        params.add(clinicianId);
        appendAlertFilters(sql, params, status, type);
        sql.append(" ORDER BY CASE WHEN al.type = 'RED_VITAL' THEN 0 ELSE 1 END, al.occurred_at DESC");
        return jdbc.query(sql.toString(), (rs, row) -> mapAlert(rs, now), params.toArray());
    }

    public List<AlertDtos.AlertView> listAllAlerts(String status, String type, Instant now) {
        StringBuilder sql = new StringBuilder(ALERT_SELECT + " WHERE 1=1");
        List<Object> params = new ArrayList<>();
        appendAlertFilters(sql, params, status, type);
        sql.append(" ORDER BY CASE WHEN al.type = 'RED_VITAL' THEN 0 ELSE 1 END, al.occurred_at DESC");
        return jdbc.query(sql.toString(), (rs, row) -> mapAlert(rs, now), params.toArray());
    }

    public List<AlertDtos.AlertView> listAlertsForPatient(UUID patientId, Instant now) {
        return jdbc.query(ALERT_SELECT + " WHERE al.patient_id = ? ORDER BY al.occurred_at DESC",
                (rs, row) -> mapAlert(rs, now), patientId);
    }

    public Optional<AlertDtos.AlertView> findAlertById(UUID alertId, Instant now) {
        return one(ALERT_SELECT + " WHERE al.id = ?", (rs, row) -> mapAlert(rs, now), alertId);
    }

    public void acknowledgeAlert(UUID alertId, UUID clinicianId, UUID actorUserId, Instant now) {
        jdbc.update("""
                UPDATE nutrition.alert
                SET status = 'ACKNOWLEDGED', acknowledged_at = ?, acknowledged_by = ?
                WHERE id = ? AND status = 'OPEN'
                """, Timestamp.from(now), clinicianId, alertId);
        jdbc.update("""
                INSERT INTO nutrition.alert_event (id, alert_id, actor_id, kind, payload)
                VALUES (?, ?, ?, 'ACKNOWLEDGED', '{}'::jsonb)
                """, UUID.randomUUID(), alertId, actorUserId);
    }

    public void resolveAlert(UUID alertId, UUID clinicianId, UUID actorUserId, String resolution, Instant now) {
        jdbc.update("""
                UPDATE nutrition.alert
                SET status = 'RESOLVED',
                    acknowledged_at = COALESCE(acknowledged_at, ?),
                    acknowledged_by = COALESCE(acknowledged_by, ?),
                    resolved_at = ?,
                    resolved_by = ?,
                    resolution = ?
                WHERE id = ? AND status <> 'RESOLVED'
                """, Timestamp.from(now), clinicianId, Timestamp.from(now), clinicianId, resolution, alertId);
        jdbc.update("""
                INSERT INTO nutrition.alert_event (id, alert_id, actor_id, kind, payload)
                VALUES (?, ?, ?, 'RESOLVED', ?::jsonb)
                """, UUID.randomUUID(), alertId, actorUserId, "{\"resolved\":true}");
    }

    public AlertDtos.AlertSummaryView doctorAlertSummary(UUID clinicianId, boolean allCases, Instant now) {
        String scopeJoin = allCases ? ""
                : " JOIN nutrition.assignment a_cur ON a_cur.patient_id = al.patient_id AND a_cur.ended_at IS NULL AND a_cur.doctor_id = ? ";
        String sql = """
                SELECT
                    count(*) FILTER (WHERE al.type = 'RED_VITAL' AND al.status = 'OPEN') AS open_red,
                    count(*) FILTER (WHERE al.type = 'RED_VITAL' AND al.status = 'ACKNOWLEDGED') AS ack_red,
                    count(*) FILTER (WHERE al.type = 'YELLOW_CALORIE' AND al.status <> 'RESOLVED') AS open_yellow,
                    count(*) FILTER (
                        WHERE al.type = 'RED_VITAL' AND (
                            (al.status = 'OPEN' AND al.acknowledge_due_at < ?)
                            OR (al.status <> 'RESOLVED' AND al.resolve_due_at < ?)
                        )
                    ) AS overdue_sla
                FROM nutrition.alert al
                """ + scopeJoin;

        Object[] params = allCases
                ? new Object[]{Timestamp.from(now), Timestamp.from(now)}
                : new Object[]{Timestamp.from(now), Timestamp.from(now), clinicianId};

        long pendingCorrections = allCases
                ? count("SELECT count(*) FROM nutrition.journal_correction_request WHERE status = 'OPEN'")
                : count("""
                        SELECT count(*) FROM nutrition.journal_correction_request r
                        JOIN nutrition.assignment a ON a.patient_id = r.patient_id AND a.ended_at IS NULL AND a.doctor_id = ?
                        WHERE r.status = 'OPEN'
                        """, clinicianId);

        return jdbc.queryForObject(sql, (rs, row) -> new AlertDtos.AlertSummaryView(
                rs.getLong("open_red"),
                rs.getLong("ack_red"),
                rs.getLong("open_yellow"),
                rs.getLong("overdue_sla"),
                pendingCorrections), params);
    }

    public void insertAuditEvent(UUID actorId, String action, String objectType, UUID objectId, String reason) {
        jdbc.update("""
                INSERT INTO nutrition.audit_event (actor_id, action, object_type, object_id, reason, metadata)
                VALUES (?, ?, ?, ?, ?, '{}'::jsonb)
                """, actorId, action, objectType, objectId, reason);
    }

    private long count(String sql, Object... args) {
        Long value = jdbc.queryForObject(sql, Long.class, args);
        return value == null ? 0L : value;
    }

    private static final String ALERT_SELECT = """
            SELECT al.id, al.patient_id, u.full_name AS patient_name, al.assignment_id,
                   al.type, al.status, al.journal_date, al.occurred_at,
                   al.acknowledge_due_at, al.resolve_due_at, al.acknowledged_at, al.acknowledged_by,
                   al.resolved_at, al.resolved_by, al.resolution,
                   vm.kind::text AS vm_kind, vm.value_1 AS vm_v1, vm.value_2 AS vm_v2, vm.unit AS vm_unit,
                   ca.actual_kcal AS ca_actual, ca.target_kcal AS ca_target, ca.deviation_percent AS ca_dev
            FROM nutrition.alert al
            JOIN nutrition.app_user u ON u.id = al.patient_id
            LEFT JOIN nutrition.vital_assessment va ON va.id = al.vital_assessment_id
            LEFT JOIN nutrition.vital_measurement vm ON vm.id = va.measurement_id
            LEFT JOIN nutrition.calorie_assessment ca ON ca.id = al.calorie_assessment_id
            """;

    private void appendAlertFilters(StringBuilder sql, List<Object> params, String status, String type) {
        if (status != null && !status.isBlank()) {
            sql.append(" AND al.status = ?");
            params.add(status);
        }
        if (type != null && !type.isBlank()) {
            sql.append(" AND al.type = ?");
            params.add(type);
        }
    }

    private AlertDtos.AlertView mapAlert(ResultSet rs, Instant now) throws SQLException {
        AlertStatus status = AlertStatus.valueOf(rs.getString("status"));
        Instant ackDue = instant(rs, "acknowledge_due_at");
        Instant resolveDue = instant(rs, "resolve_due_at");
        boolean ackOverdue = status == AlertStatus.OPEN && ackDue != null && now.isAfter(ackDue);
        boolean resOverdue = status != AlertStatus.RESOLVED && resolveDue != null && now.isAfter(resolveDue);
        var jDate = rs.getDate("journal_date");
        String detailSummary = buildDetailSummary(rs);
        return new AlertDtos.AlertView(
                rs.getObject("id", UUID.class),
                rs.getObject("patient_id", UUID.class),
                rs.getString("patient_name"),
                rs.getObject("assignment_id", UUID.class),
                rs.getString("type"),
                status,
                jDate == null ? null : jDate.toLocalDate(),
                instant(rs, "occurred_at"),
                ackDue,
                resolveDue,
                instant(rs, "acknowledged_at"),
                rs.getObject("acknowledged_by", UUID.class),
                instant(rs, "resolved_at"),
                rs.getObject("resolved_by", UUID.class),
                rs.getString("resolution"),
                ackOverdue,
                resOverdue,
                detailSummary,
                HealthMetricService.MEDICAL_DISCLAIMER
        );
    }

    private static String buildDetailSummary(ResultSet rs) throws SQLException {
        String vmKind = rs.getString("vm_kind");
        if ("BP".equals(vmKind)) {
            var v1 = rs.getBigDecimal("vm_v1");
            var v2 = rs.getBigDecimal("vm_v2");
            if (v1 != null && v2 != null) {
                return "Huyết áp " + v1.stripTrailingZeros().toPlainString() + "/"
                        + v2.stripTrailingZeros().toPlainString() + " mmHg";
            }
        } else if ("GLUCOSE".equals(vmKind)) {
            var v1 = rs.getBigDecimal("vm_v1");
            String unit = rs.getString("vm_unit");
            if (v1 != null) {
                String u = "MG_DL".equals(unit) ? "mg/dL" : "mmol/L";
                return "Đường huyết " + v1.stripTrailingZeros().toPlainString() + " " + u;
            }
        }
        var actual = rs.getBigDecimal("ca_actual");
        var target = rs.getBigDecimal("ca_target");
        var dev = rs.getBigDecimal("ca_dev");
        if (actual != null && target != null) {
            String devPart = dev != null
                    ? " (lệch " + dev.setScale(1, java.math.RoundingMode.HALF_UP).stripTrailingZeros().toPlainString() + "%)"
                    : "";
            return actual.stripTrailingZeros().toPlainString() + " / "
                    + target.stripTrailingZeros().toPlainString() + " kcal" + devPart;
        }
        return null;
    }

    private static Instant instant(ResultSet rs, String col) throws SQLException {
        Timestamp ts = rs.getTimestamp(col);
        return ts == null ? null : ts.toInstant();
    }

    private <T> Optional<T> one(String sql, RowMapper<T> mapper, Object... args) {
        return jdbc.query(sql, mapper, args).stream().findFirst();
    }
}
