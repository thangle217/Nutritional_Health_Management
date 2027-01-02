package com.nhom12.nutrition.healthmetric;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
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
public class HealthMetricStore {

    private final JdbcTemplate jdbc;
    private final ObjectMapper mapper;

    public HealthMetricStore(JdbcTemplate jdbc, ObjectMapper mapper) {
        this.jdbc = jdbc;
        this.mapper = mapper;
    }

    public boolean isDoctorAssignedToPatient(UUID clinicianId, UUID patientId) {
        return Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS(
                    SELECT 1 FROM nutrition.assignment
                    WHERE doctor_id = ? AND patient_id = ? AND ended_at IS NULL
                )
                """, Boolean.class, clinicianId, patientId));
    }

    public boolean hasActiveTrackingAssignment(UUID patientId) {
        return Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS(
                    SELECT 1 FROM nutrition.assignment
                    WHERE patient_id = ? AND status = 'TRACKING' AND ended_at IS NULL
                )
                """, Boolean.class, patientId));
    }

    public boolean hasAnyAssignment(UUID patientId) {
        return Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS(
                    SELECT 1 FROM nutrition.assignment
                    WHERE patient_id = ? AND ended_at IS NULL
                )
                """, Boolean.class, patientId));
    }

    public Optional<ActiveAssignment> findActiveAssignment(UUID patientId) {
        return one("""
                SELECT id, doctor_id, status FROM nutrition.assignment
                WHERE patient_id = ? AND ended_at IS NULL
                ORDER BY started_at DESC LIMIT 1
                """, (rs, row) -> new ActiveAssignment(
                rs.getObject("id", UUID.class),
                rs.getObject("doctor_id", UUID.class),
                rs.getString("status")), patientId);
    }

    public Optional<BigDecimal> findPatientHeightCm(UUID patientId) {
        return one("SELECT baseline_height_cm FROM nutrition.patient WHERE id = ?",
                (rs, row) -> rs.getBigDecimal("baseline_height_cm"), patientId);
    }

    public boolean measurementBelongsToPatient(UUID measurementId, UUID patientId) {
        return Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS(SELECT 1 FROM nutrition.vital_measurement WHERE id = ? AND patient_id = ?)
                """, Boolean.class, measurementId, patientId));
    }

    public UUID insertMeasurement(UUID patientId, VitalKind kind, Instant measuredAt, String unit,
                                  String contextCode, BigDecimal value1, BigDecimal value2,
                                  BigDecimal recordedHeightCm, UUID replacesId) {
        UUID id = UUID.randomUUID();
        jdbc.update("""
                INSERT INTO nutrition.vital_measurement
                    (id, patient_id, kind, measured_at, unit, context_code,
                     value_1, value_2, recorded_height_cm, replaces_id)
                VALUES (?, ?, ?::nutrition.vital_kind, ?, ?, ?, ?, ?, ?, ?)
                """, id, patientId, kind.name(), Timestamp.from(measuredAt), unit, contextCode,
                value1, value2, recordedHeightCm, replacesId);
        jdbc.update("INSERT INTO nutrition.patient_interaction (patient_id, kind) VALUES (?, 'DATA_ENTRY')",
                patientId);
        return id;
    }

    public List<ThresholdEvaluator.RuleCandidate> findApplicableRules(UUID patientId, VitalKind kind,
                                                                      String unit, String contextCode,
                                                                      Instant measuredAt) {
        boolean glucoseCrossUnit = kind == VitalKind.GLUCOSE;
        String sql = glucoseCrossUnit
                ? """
                SELECT r.id, r.code, r.version_no, r.patient_id, r.condition_id, r.condition_priority, r.unit,
                       c.operand, c.comparison, c.limit_value
                FROM nutrition.threshold_rule r
                JOIN nutrition.threshold_clause c ON c.rule_id = r.id
                WHERE r.status = 'APPROVED'
                  AND r.kind = ?::nutrition.vital_kind
                  AND r.unit IN ('MMOL_L', 'MG_DL')
                  AND lower(r.context_code) = lower(?)
                  AND r.effective_from <= ?
                  AND (r.effective_until IS NULL OR r.effective_until > ?)
                  AND (
                      r.patient_id = ?
                      OR (r.patient_id IS NULL AND r.condition_id IS NULL)
                      OR (r.condition_id IS NOT NULL AND EXISTS (
                          SELECT 1 FROM nutrition.health_declaration hd
                          WHERE hd.patient_id = ?
                            AND hd.condition_id = r.condition_id
                            AND hd.status = 'CONFIRMED'
                      ))
                  )
                ORDER BY r.id, c.id
                """
                : """
                SELECT r.id, r.code, r.version_no, r.patient_id, r.condition_id, r.condition_priority, r.unit,
                       c.operand, c.comparison, c.limit_value
                FROM nutrition.threshold_rule r
                JOIN nutrition.threshold_clause c ON c.rule_id = r.id
                WHERE r.status = 'APPROVED'
                  AND r.kind = ?::nutrition.vital_kind
                  AND r.unit = ?
                  AND lower(r.context_code) = lower(?)
                  AND r.effective_from <= ?
                  AND (r.effective_until IS NULL OR r.effective_until > ?)
                  AND (
                      r.patient_id = ?
                      OR (r.patient_id IS NULL AND r.condition_id IS NULL)
                      OR (r.condition_id IS NOT NULL AND EXISTS (
                          SELECT 1 FROM nutrition.health_declaration hd
                          WHERE hd.patient_id = ?
                            AND hd.condition_id = r.condition_id
                            AND hd.status = 'CONFIRMED'
                      ))
                  )
                ORDER BY r.id, c.id
                """;
        RowMapper<RuleRow> mapper = (rs, row) -> new RuleRow(
                rs.getObject("id", UUID.class),
                rs.getString("code"),
                rs.getInt("version_no"),
                rs.getObject("patient_id", UUID.class),
                rs.getObject("condition_id", UUID.class),
                (Integer) rs.getObject("condition_priority"),
                rs.getString("unit"),
                rs.getString("operand"),
                rs.getString("comparison"),
                rs.getBigDecimal("limit_value"));
        List<RuleRow> rows = glucoseCrossUnit
                ? jdbc.query(sql, mapper, kind.name(), contextCode, Timestamp.from(measuredAt), Timestamp.from(measuredAt),
                        patientId, patientId)
                : jdbc.query(sql, mapper, kind.name(), unit, contextCode, Timestamp.from(measuredAt), Timestamp.from(measuredAt),
                        patientId, patientId);

        Map<UUID, ThresholdEvaluator.RuleCandidate> grouped = new LinkedHashMap<>();
        Map<UUID, List<ThresholdEvaluator.Clause>> clausesByRule = new LinkedHashMap<>();
        for (RuleRow r : rows) {
            clausesByRule.computeIfAbsent(r.id(), k -> new ArrayList<>())
                    .add(new ThresholdEvaluator.Clause(r.operand(), r.comparison(), r.limitValue()));
            grouped.putIfAbsent(r.id(), new ThresholdEvaluator.RuleCandidate(
                    r.id(), r.code(), r.versionNo(), r.patientId(), r.conditionId(), r.conditionPriority(),
                    r.unit(), clausesByRule.get(r.id())));
        }
        return new ArrayList<>(grouped.values());
    }

    public UUID insertVitalAssessment(UUID measurementId, UUID patientId, UUID ruleId,
                                      String state, List<String> matchedClauses) {
        UUID id = UUID.randomUUID();
        String json = matchedClauses == null || matchedClauses.isEmpty() ? null : toJson(matchedClauses);
        jdbc.update("""
                INSERT INTO nutrition.vital_assessment
                    (id, measurement_id, patient_id, rule_id, state, matched_values)
                VALUES (?, ?, ?, ?, ?, ?::jsonb)
                """, id, measurementId, patientId, ruleId, state, json);
        return id;
    }

    public UUID createRedAlert(UUID patientId, UUID assignmentId, UUID vitalAssessmentId,
                               UUID actorId, Instant occurredAt) {
        UUID alertId = UUID.randomUUID();
        Instant ackDue = occurredAt.plus(60, ChronoUnit.MINUTES);
        Instant resolveDue = occurredAt.plus(2, ChronoUnit.HOURS);
        jdbc.update("""
                INSERT INTO nutrition.alert
                    (id, patient_id, assignment_id, type, vital_assessment_id, occurred_at,
                     status, acknowledge_due_at, resolve_due_at)
                VALUES (?, ?, ?, 'RED_VITAL', ?, ?, 'OPEN', ?, ?)
                ON CONFLICT (vital_assessment_id) DO NOTHING
                """, alertId, patientId, assignmentId, vitalAssessmentId,
                Timestamp.from(occurredAt), Timestamp.from(ackDue), Timestamp.from(resolveDue));
        jdbc.update("""
                INSERT INTO nutrition.alert_event (id, alert_id, actor_id, kind, payload)
                VALUES (?, ?, ?, 'CREATED', ?::jsonb)
                """, UUID.randomUUID(), alertId, actorId, "{\"vitalAssessmentId\":\"" + vitalAssessmentId + "\"}");
        return alertId;
    }

    public void queueRedAlertNotifications(UUID doctorId, UUID alertId) {
        if (doctorId == null) {
            return;
        }
        String eventKey = "RED_VITAL:" + alertId;
        jdbc.update("""
                INSERT INTO nutrition.notification
                    (id, recipient_id, channel, event_key, alert_id, status)
                VALUES (?, ?, 'IN_APP', ?, ?, 'QUEUED')
                ON CONFLICT (recipient_id, channel, event_key) DO NOTHING
                """, UUID.randomUUID(), doctorId, eventKey, alertId);
        jdbc.update("""
                INSERT INTO nutrition.notification
                    (id, recipient_id, channel, event_key, alert_id, status)
                VALUES (?, ?, 'EMAIL', ?, ?, 'QUEUED')
                ON CONFLICT (recipient_id, channel, event_key) DO NOTHING
                """, UUID.randomUUID(), doctorId, eventKey, alertId);
    }

    public Optional<VitalDtos.VitalMeasurementView> findMeasurementById(UUID id) {
        return one(BASE_SELECT + " WHERE vm.id = ?", this::mapMeasurement, id);
    }

    public List<VitalDtos.VitalMeasurementView> listMeasurements(UUID patientId, VitalKind kind, int limit) {
        if (kind != null) {
            return jdbc.query(BASE_SELECT + " WHERE vm.patient_id = ? AND vm.kind = ?::nutrition.vital_kind ORDER BY vm.measured_at DESC LIMIT ?",
                    this::mapMeasurement, patientId, kind.name(), limit);
        }
        return jdbc.query(BASE_SELECT + " WHERE vm.patient_id = ? ORDER BY vm.measured_at DESC LIMIT ?",
                this::mapMeasurement, patientId, limit);
    }

    public List<VitalDtos.WeightPoint> listWeightSeries(UUID patientId, int days) {
        return jdbc.query("""
                SELECT measured_at, value_1, bmi
                FROM nutrition.vital_measurement
                WHERE patient_id = ? AND kind = 'WEIGHT'
                  AND measured_at >= now() - (? || ' days')::interval
                ORDER BY measured_at ASC
                """, (rs, row) -> new VitalDtos.WeightPoint(
                instant(rs, "measured_at"),
                rs.getBigDecimal("value_1"),
                rs.getBigDecimal("bmi")), patientId, days);
    }

    public List<VitalDtos.BpPoint> listBpSeries(UUID patientId, int days) {
        return jdbc.query("""
                SELECT measured_at, value_1, value_2, context_code
                FROM nutrition.vital_measurement
                WHERE patient_id = ? AND kind = 'BP'
                  AND measured_at >= now() - (? || ' days')::interval
                ORDER BY measured_at ASC
                """, (rs, row) -> new VitalDtos.BpPoint(
                instant(rs, "measured_at"),
                rs.getBigDecimal("value_1"),
                rs.getBigDecimal("value_2"),
                rs.getString("context_code")), patientId, days);
    }

    public List<VitalDtos.GlucosePoint> listGlucoseSeries(UUID patientId, int days) {
        return jdbc.query("""
                SELECT measured_at, value_1, unit, context_code
                FROM nutrition.vital_measurement
                WHERE patient_id = ? AND kind = 'GLUCOSE'
                  AND measured_at >= now() - (? || ' days')::interval
                ORDER BY measured_at ASC
                """, (rs, row) -> new VitalDtos.GlucosePoint(
                instant(rs, "measured_at"),
                rs.getBigDecimal("value_1"),
                rs.getString("unit"),
                rs.getString("context_code")), patientId, days);
    }

    public List<VitalDtos.DailyNutritionPoint> listNutritionSeries(UUID patientId, int days) {
        return jdbc.query("""
                SELECT dns.journal_date,
                       dns.total_kcal,
                       pv.target_kcal,
                       COALESCE(dns.water_ml, 0) AS water_ml
                FROM nutrition.daily_nutrition_summary dns
                LEFT JOIN nutrition.prescription_day pd ON pd.id = dns.applied_day_id
                LEFT JOIN nutrition.prescription_version pv ON pv.id = pd.version_id
                WHERE dns.patient_id = ?
                  AND dns.journal_date >= current_date - ?
                ORDER BY dns.journal_date ASC
                """, (rs, row) -> new VitalDtos.DailyNutritionPoint(
                rs.getDate("journal_date").toLocalDate(),
                rs.getBigDecimal("total_kcal"),
                rs.getBigDecimal("target_kcal"),
                rs.getInt("water_ml")), patientId, days);
    }

    private static final String BASE_SELECT = """
            SELECT vm.id, vm.patient_id, vm.kind, vm.measured_at, vm.entered_at, vm.unit, vm.context_code,
                   vm.value_1, vm.value_2, vm.recorded_height_cm, vm.bmi, vm.replaces_id,
                   va.id AS va_id, va.rule_id AS va_rule_id, va.state AS va_state,
                   va.matched_values AS va_matched, va.assessed_at AS va_assessed_at,
                   a.id AS red_alert_id
            FROM nutrition.vital_measurement vm
            LEFT JOIN LATERAL (
                SELECT id, rule_id, state, matched_values, assessed_at
                FROM nutrition.vital_assessment
                WHERE measurement_id = vm.id
                ORDER BY assessed_at DESC, id DESC LIMIT 1
            ) va ON true
            LEFT JOIN nutrition.alert a ON a.vital_assessment_id = va.id
            """;

    private VitalDtos.VitalMeasurementView mapMeasurement(ResultSet rs, int row) throws SQLException {
        UUID vaId = rs.getObject("va_id", UUID.class);
        VitalDtos.VitalAssessmentView assessment = vaId == null ? null : new VitalDtos.VitalAssessmentView(
                vaId,
                rs.getObject("va_rule_id", UUID.class),
                rs.getString("va_state"),
                parseJson(rs.getString("va_matched")),
                instant(rs, "va_assessed_at")
        );
        VitalKind kind = VitalKind.valueOf(rs.getString("kind"));
        String unit = rs.getString("unit");
        BigDecimal value1 = rs.getBigDecimal("value_1");
        BigDecimal value2 = rs.getBigDecimal("value_2");
        boolean emergency = ThresholdEvaluator.isEmergencyCritical(kind, unit, value1, value2);
        return new VitalDtos.VitalMeasurementView(
                rs.getObject("id", UUID.class),
                rs.getObject("patient_id", UUID.class),
                kind,
                instant(rs, "measured_at"),
                instant(rs, "entered_at"),
                unit,
                rs.getString("context_code"),
                value1,
                value2,
                rs.getBigDecimal("recorded_height_cm"),
                rs.getBigDecimal("bmi"),
                rs.getObject("replaces_id", UUID.class),
                assessment,
                rs.getObject("red_alert_id", UUID.class),
                emergency,
                emergency ? ThresholdEvaluator.EMERGENCY_GUIDANCE : null
        );
    }

    private String toJson(Object obj) {
        try {
            return mapper.writeValueAsString(obj);
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("Lỗi tuần tự hóa JSON", ex);
        }
    }

    private JsonNode parseJson(String raw) {
        try {
            return raw == null ? null : mapper.readTree(raw);
        } catch (JsonProcessingException ex) {
            return null;
        }
    }

    private static Instant instant(ResultSet rs, String col) throws SQLException {
        Timestamp ts = rs.getTimestamp(col);
        return ts == null ? null : ts.toInstant();
    }

    private <T> Optional<T> one(String sql, RowMapper<T> mapper, Object... args) {
        return jdbc.query(sql, mapper, args).stream().findFirst();
    }

    public record ActiveAssignment(UUID id, UUID doctorId, String status) {
    }

    private record RuleRow(
            UUID id, String code, int versionNo, UUID patientId, UUID conditionId,
            Integer conditionPriority, String unit, String operand, String comparison, BigDecimal limitValue) {
    }
}
