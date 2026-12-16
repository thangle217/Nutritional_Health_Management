package com.nhom12.nutrition.alert;

import com.nhom12.nutrition.healthmetric.VitalKind;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class AlertDtos {

    private AlertDtos() {
    }

    public record ThresholdClauseInput(
            @NotBlank @Pattern(regexp = "SYSTOLIC|DIASTOLIC|GLUCOSE") String operand,
            @NotBlank @Pattern(regexp = "LT|LE|GT|GE") String comparison,
            @NotNull @DecimalMin(value = "0.001") BigDecimal limitValue
    ) {
    }

    public record CreateThresholdRuleRequest(
            @NotBlank String code,
            @NotNull VitalKind kind,
            @NotBlank String unit,
            @NotBlank String contextCode,
            UUID patientId,
            UUID conditionId,
            @Min(1) Integer conditionPriority,
            @NotNull Instant effectiveFrom,
            Instant effectiveUntil,
            boolean approveImmediately,
            @NotEmpty @Valid List<ThresholdClauseInput> clauses
    ) {
    }

    public record ThresholdClauseView(UUID id, String operand, String comparison, BigDecimal limitValue) {
    }

    public record ThresholdRuleView(
            UUID id,
            String code,
            int versionNo,
            VitalKind kind,
            String unit,
            String contextCode,
            UUID patientId,
            UUID conditionId,
            Integer conditionPriority,
            String status,
            Instant effectiveFrom,
            Instant effectiveUntil,
            UUID approvedBy,
            Instant approvedAt,
            List<ThresholdClauseView> clauses
    ) {
    }

    public record ResolveAlertRequest(
            @NotBlank String resolution
    ) {
    }

    public record AlertView(
            UUID id,
            UUID patientId,
            String patientName,
            UUID assignmentId,
            String type,
            AlertStatus status,
            LocalDate journalDate,
            Instant occurredAt,
            Instant acknowledgeDueAt,
            Instant resolveDueAt,
            Instant acknowledgedAt,
            UUID acknowledgedBy,
            Instant resolvedAt,
            UUID resolvedBy,
            String resolution,
            boolean acknowledgeOverdue,
            boolean resolveOverdue,
            String detailSummary,
            String disclaimer
    ) {
    }

    public record AlertSummaryView(
            long openRedCount,
            long acknowledgedRedCount,
            long openYellowCount,
            long overdueSlaCount,
            long pendingCorrectionCount
    ) {
    }
}
