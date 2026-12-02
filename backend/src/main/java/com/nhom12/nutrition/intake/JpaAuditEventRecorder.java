package com.nhom12.nutrition.intake;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Component;

/**
 * Ghi bản ghi kiểm toán vào {@code nutrition.audit_event} bằng native SQL để không sửa entity
 * {@code AuditEvent} thuộc phạm vi thành viên khác.
 */
@Component
public class JpaAuditEventRecorder implements AuditEventRecorder {

    private static final String INSERT_SQL = """
            INSERT INTO nutrition.audit_event
                (actor_id, action, object_type, object_id, patient_id, reason, metadata)
            VALUES
                (CAST(NULLIF(:actorId, '') AS uuid),
                 :action,
                 :objectType,
                 CAST(NULLIF(:objectId, '') AS uuid),
                 CAST(NULLIF(:patientId, '') AS uuid),
                 :reason,
                 CAST(:metadata AS jsonb))
            """;

    @PersistenceContext
    private EntityManager entityManager;

    private final ObjectMapper objectMapper;

    public JpaAuditEventRecorder(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    @Override
    public void record(
            UUID actorId,
            String action,
            String objectType,
            UUID objectId,
            UUID patientId,
            String reason,
            Map<String, Object> metadata
    ) {
        String metadataJson = serializeMetadata(metadata);
        entityManager.createNativeQuery(INSERT_SQL)
                .setParameter("actorId", actorId == null ? "" : actorId.toString())
                .setParameter("action", action)
                .setParameter("objectType", objectType)
                .setParameter("objectId", objectId == null ? "" : objectId.toString())
                .setParameter("patientId", patientId == null ? "" : patientId.toString())
                .setParameter("reason", reason)
                .setParameter("metadata", metadataJson)
                .executeUpdate();
    }

    private String serializeMetadata(Map<String, Object> metadata) {
        if (metadata == null || metadata.isEmpty()) {
            return "{}";
        }
        try {
            return objectMapper.writeValueAsString(metadata);
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("Không thể tuần tự hóa metadata kiểm toán", ex);
        }
    }
}
