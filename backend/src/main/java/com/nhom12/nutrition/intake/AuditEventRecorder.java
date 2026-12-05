package com.nhom12.nutrition.intake;

import java.util.Map;
import java.util.UUID;

/**
 * Cổng ghi sự kiện kiểm toán vào bảng {@code nutrition.audit_event}.
 */
public interface AuditEventRecorder {

    void record(
            UUID actorId,
            String action,
            String objectType,
            UUID objectId,
            UUID patientId,
            String reason,
            Map<String, Object> metadata
    );
}
