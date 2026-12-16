package com.nhom12.nutrition.audit;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class AdminOpsStore {

    private final JdbcTemplate jdbc;
    private final ObjectMapper mapper;

    public AdminOpsStore(JdbcTemplate jdbc, ObjectMapper mapper) {
        this.jdbc = jdbc;
        this.mapper = mapper;
    }

    public List<AdminOpsDtos.SystemSettingView> listSettings() {
        return jdbc.query("""
                SELECT setting_key, value_json, description, version_no, updated_by, updated_at
                FROM nutrition.system_setting
                ORDER BY setting_key ASC
                """, (rs, row) -> new AdminOpsDtos.SystemSettingView(
                rs.getString("setting_key"),
                parseJson(rs.getString("value_json")),
                rs.getString("description"),
                rs.getInt("version_no"),
                rs.getObject("updated_by", UUID.class),
                instant(rs, "updated_at"),
                List.of()
        ));
    }

    public Optional<AdminOpsDtos.SystemSettingView> findSettingWithHistory(String key) {
        Optional<AdminOpsDtos.SystemSettingView> header = jdbc.query("""
                SELECT setting_key, value_json, description, version_no, updated_by, updated_at
                FROM nutrition.system_setting
                WHERE setting_key = ?
                """, (rs, row) -> new AdminOpsDtos.SystemSettingView(
                rs.getString("setting_key"),
                parseJson(rs.getString("value_json")),
                rs.getString("description"),
                rs.getInt("version_no"),
                rs.getObject("updated_by", UUID.class),
                instant(rs, "updated_at"),
                List.of()
        ), key).stream().findFirst();

        if (header.isEmpty()) {
            return Optional.empty();
        }
        List<AdminOpsDtos.SettingHistoryView> history = jdbc.query("""
                SELECT id, setting_key, version_no, old_value_json, new_value_json,
                       change_reason, changed_by, changed_at
                FROM nutrition.system_setting_history
                WHERE setting_key = ?
                ORDER BY version_no DESC
                """, (rs, row) -> new AdminOpsDtos.SettingHistoryView(
                rs.getLong("id"),
                rs.getString("setting_key"),
                rs.getInt("version_no"),
                parseJson(rs.getString("old_value_json")),
                parseJson(rs.getString("new_value_json")),
                rs.getString("change_reason"),
                rs.getObject("changed_by", UUID.class),
                instant(rs, "changed_at")
        ), key);

        AdminOpsDtos.SystemSettingView h = header.get();
        return Optional.of(new AdminOpsDtos.SystemSettingView(
                h.settingKey(), h.valueJson(), h.description(), h.versionNo(),
                h.updatedBy(), h.updatedAt(), history));
    }

    public void upsertSettingWithHistory(String key, JsonNode newValue, String description,
                                         String changeReason, UUID actorId, Instant now) {
        Optional<AdminOpsDtos.SystemSettingView> existing = findSettingWithHistory(key);
        int nextVersion;
        JsonNode oldValue;
        if (existing.isPresent()) {
            nextVersion = existing.get().versionNo() + 1;
            oldValue = existing.get().valueJson();
            jdbc.update("""
                    UPDATE nutrition.system_setting
                    SET value_json = ?::jsonb,
                        description = COALESCE(?, description),
                        version_no = ?,
                        updated_by = ?,
                        updated_at = ?
                    WHERE setting_key = ?
                    """, toJson(newValue), description, nextVersion, actorId, Timestamp.from(now), key);
        } else {
            nextVersion = 1;
            oldValue = null;
            jdbc.update("""
                    INSERT INTO nutrition.system_setting
                        (setting_key, value_json, description, version_no, updated_by, updated_at)
                    VALUES (?, ?::jsonb, ?, 1, ?, ?)
                    """, key, toJson(newValue), description, actorId, Timestamp.from(now));
        }

        jdbc.update("""
                INSERT INTO nutrition.system_setting_history
                    (setting_key, version_no, old_value_json, new_value_json, change_reason, changed_by, changed_at)
                VALUES (?, ?, ?::jsonb, ?::jsonb, ?, ?, ?)
                """, key, nextVersion, oldValue == null ? null : toJson(oldValue), toJson(newValue),
                changeReason, actorId, Timestamp.from(now));

        insertAuditEvent(actorId, "SYSTEM_SETTING_UPDATED", "system_setting", null, changeReason,
                "{\"settingKey\":\"" + key.replace("\"", "") + "\",\"versionNo\":" + nextVersion + "}");
    }

    public List<AdminOpsDtos.OperationRunView> listOperations(String taskCode, int limit) {
        StringBuilder sql = new StringBuilder("""
                SELECT id, task_code, status, started_at, finished_at, metadata
                FROM nutrition.operation_run
                WHERE 1=1
                """);
        List<Object> params = new ArrayList<>();
        if (taskCode != null && !taskCode.isBlank()) {
            sql.append(" AND task_code = ?");
            params.add(taskCode);
        }
        sql.append(" ORDER BY started_at DESC LIMIT ?");
        params.add(limit);
        return jdbc.query(sql.toString(), (rs, row) -> new AdminOpsDtos.OperationRunView(
                rs.getLong("id"),
                rs.getString("task_code"),
                rs.getString("status"),
                instant(rs, "started_at"),
                instant(rs, "finished_at"),
                parseJson(rs.getString("metadata"))
        ), params.toArray());
    }

    public Optional<AdminOpsDtos.OperationRunView> findOperationById(Long id) {
        return jdbc.query("""
                SELECT id, task_code, status, started_at, finished_at, metadata
                FROM nutrition.operation_run WHERE id = ?
                """, (rs, row) -> new AdminOpsDtos.OperationRunView(
                rs.getLong("id"),
                rs.getString("task_code"),
                rs.getString("status"),
                instant(rs, "started_at"),
                instant(rs, "finished_at"),
                parseJson(rs.getString("metadata"))
        ), id).stream().findFirst();
    }

    public Long recordCompletedOperation(String taskCode, String status, Instant startedAt,
                                         Instant finishedAt, String metadataJson) {
        return jdbc.queryForObject("""
                INSERT INTO nutrition.operation_run (task_code, status, started_at, finished_at, metadata)
                VALUES (?, ?, ?, ?, ?::jsonb)
                RETURNING id
                """, Long.class, taskCode, status, Timestamp.from(startedAt),
                Timestamp.from(finishedAt), metadataJson);
    }

    public List<AdminOpsDtos.AuditLogView> listAuditLogs(String action, String objectType,
                                                         boolean includeClinical, int limit) {
        StringBuilder sql = new StringBuilder("""
                SELECT ae.id, ae.actor_id, u.full_name AS actor_name, ae.action, ae.object_type,
                       ae.object_id, ae.patient_id, p.full_name AS patient_name,
                       ae.reason, host(ae.source_ip) AS source_ip,
                       ae.metadata, ae.occurred_at
                FROM nutrition.audit_event ae
                LEFT JOIN nutrition.app_user u ON u.id = ae.actor_id
                LEFT JOIN nutrition.app_user p ON p.id = ae.patient_id
                WHERE 1=1
                """);
        List<Object> params = new ArrayList<>();
        if (action != null && !action.isBlank()) {
            sql.append(" AND ae.action = ?");
            params.add(action);
        }
        if (objectType != null && !objectType.isBlank()) {
            sql.append(" AND ae.object_type = ?");
            params.add(objectType);
        }
        sql.append(" ORDER BY ae.occurred_at DESC, ae.id DESC LIMIT ?");
        params.add(limit);

        return jdbc.query(sql.toString(), (rs, row) -> {
            UUID rawPatientId = rs.getObject("patient_id", UUID.class);
            String rawPatientName = rs.getString("patient_name");
            JsonNode rawMetadata = parseJson(rs.getString("metadata"));
            boolean isClinical = rawPatientId != null || isClinicalObject(rs.getString("object_type"));
            boolean masked = isClinical && !includeClinical;

            JsonNode safeMeta = masked ? maskMetadata(rawMetadata) : rawMetadata;
            UUID safePatientId = masked ? null : rawPatientId;
            String safePatientName = masked ? null : rawPatientName;

            return new AdminOpsDtos.AuditLogView(
                    rs.getLong("id"),
                    rs.getObject("actor_id", UUID.class),
                    rs.getString("actor_name"),
                    rs.getString("action"),
                    rs.getString("object_type"),
                    masked ? null : rs.getObject("object_id", UUID.class),
                    safePatientId,
                    safePatientName,
                    rs.getString("reason"),
                    rs.getString("source_ip"),
                    safeMeta,
                    masked,
                    instant(rs, "occurred_at")
            );
        }, params.toArray());
    }

    public AdminOpsDtos.AdminOpsSummaryView summary() {
        long settingsCount = count("SELECT count(*) FROM nutrition.system_setting");
        long ops24h = count("SELECT count(*) FROM nutrition.operation_run WHERE started_at >= now() - interval '24 hours'");
        long failedOps24h = count("SELECT count(*) FROM nutrition.operation_run WHERE status = 'FAILED' AND started_at >= now() - interval '24 hours'");
        long audits24h = count("SELECT count(*) FROM nutrition.audit_event WHERE occurred_at >= now() - interval '24 hours'");
        return new AdminOpsDtos.AdminOpsSummaryView(settingsCount, ops24h, failedOps24h, audits24h);
    }

    public void insertAuditEvent(UUID actorId, String action, String objectType, UUID objectId,
                                 String reason, String metadataJson) {
        jdbc.update("""
                INSERT INTO nutrition.audit_event (actor_id, action, object_type, object_id, reason, metadata)
                VALUES (?, ?, ?, ?, ?, ?::jsonb)
                """, actorId, action, objectType, objectId, reason, metadataJson);
    }

    private boolean isClinicalObject(String objectType) {
        if (objectType == null) return false;
        String lower = objectType.toLowerCase();
        return lower.contains("patient") || lower.contains("prescription") || lower.contains("journal")
                || lower.contains("vital") || lower.contains("alert") || lower.contains("declaration");
    }

    private JsonNode maskMetadata(JsonNode raw) {
        ObjectNode masked = mapper.createObjectNode();
        masked.put("masked", true);
        masked.put("notice", "Dữ liệu lâm sàng được che mặc định. Cần nhập lý do hỗ trợ để xem chi tiết.");
        return masked;
    }

    private long count(String sql) {
        Long value = jdbc.queryForObject(sql, Long.class);
        return value == null ? 0L : value;
    }

    private String toJson(JsonNode node) {
        try {
            return mapper.writeValueAsString(node);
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
}
