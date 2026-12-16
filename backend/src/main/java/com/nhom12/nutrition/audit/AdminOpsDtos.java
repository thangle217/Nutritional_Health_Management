package com.nhom12.nutrition.audit;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class AdminOpsDtos {

    private AdminOpsDtos() {
    }

    public record UpdateSettingRequest(
            @NotNull JsonNode valueJson,
            String description,
            @NotBlank String changeReason
    ) {
    }

    public record SettingHistoryView(
            Long id,
            String settingKey,
            int versionNo,
            JsonNode oldValueJson,
            JsonNode newValueJson,
            String changeReason,
            UUID changedBy,
            Instant changedAt
    ) {
    }

    public record SystemSettingView(
            String settingKey,
            JsonNode valueJson,
            String description,
            int versionNo,
            UUID updatedBy,
            Instant updatedAt,
            List<SettingHistoryView> history
    ) {
    }

    public record TriggerOperationRequest(
            @NotBlank @Pattern(regexp = "BR06_COMPLIANCE_SWEEP|BR07_PRESCRIPTION_DUE_SWEEP|DB_BACKUP_CHECK")
            String taskCode,
            LocalDate asOfDate,
            String note
    ) {
    }

    public record OperationRunView(
            Long id,
            String taskCode,
            String status,
            Instant startedAt,
            Instant finishedAt,
            JsonNode metadata
    ) {
    }

    public record AuditLogView(
            Long id,
            UUID actorId,
            String actorName,
            String action,
            String objectType,
            UUID objectId,
            UUID patientId,
            String patientName,
            String reason,
            String sourceIp,
            JsonNode metadata,
            boolean clinicalMasked,
            Instant occurredAt
    ) {
    }

    public record AdminOpsSummaryView(
            long settingsCount,
            long operationsLast24h,
            long failedOperationsLast24h,
            long auditEventsLast24h
    ) {
    }
}
