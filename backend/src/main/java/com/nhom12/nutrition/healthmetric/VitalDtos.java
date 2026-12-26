package com.nhom12.nutrition.healthmetric;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class VitalDtos {

    private VitalDtos() {
    }

    public record CreateVitalRequest(
            @NotNull VitalKind kind,
            @NotNull Instant measuredAt,
            @NotBlank String unit,
            @NotBlank String contextCode,
            @NotNull @DecimalMin(value = "0.001") BigDecimal value1,
            @DecimalMin(value = "0.001") BigDecimal value2,
            @DecimalMin(value = "0.01") BigDecimal recordedHeightCm,
            UUID replacesId
    ) {
    }

    public record VitalAssessmentView(
            UUID id,
            UUID ruleId,
            String state,
            JsonNode matchedValues,
            Instant assessedAt
    ) {
    }

    public record VitalMeasurementView(
            UUID id,
            UUID patientId,
            VitalKind kind,
            Instant measuredAt,
            Instant enteredAt,
            String unit,
            String contextCode,
            BigDecimal value1,
            BigDecimal value2,
            BigDecimal recordedHeightCm,
            BigDecimal bmi,
            UUID replacesId,
            VitalAssessmentView assessment,
            UUID redAlertId,
            boolean emergencyCritical,
            String emergencyGuidance
    ) {
        public VitalMeasurementView(
                UUID id,
                UUID patientId,
                VitalKind kind,
                Instant measuredAt,
                Instant enteredAt,
                String unit,
                String contextCode,
                BigDecimal value1,
                BigDecimal value2,
                BigDecimal recordedHeightCm,
                BigDecimal bmi,
                UUID replacesId,
                VitalAssessmentView assessment,
                UUID redAlertId
        ) {
            this(id, patientId, kind, measuredAt, enteredAt, unit, contextCode, value1, value2,
                    recordedHeightCm, bmi, replacesId, assessment, redAlertId, false, null);
        }
    }

    public record WeightPoint(Instant measuredAt, BigDecimal weightKg, BigDecimal bmi) {
    }

    public record BpPoint(Instant measuredAt, BigDecimal systolic, BigDecimal diastolic, String contextCode) {
    }

    public record GlucosePoint(Instant measuredAt, BigDecimal value, String unit, String contextCode) {
    }

    public record DailyNutritionPoint(LocalDate date, BigDecimal actualKcal, BigDecimal targetKcal, int waterMl) {
    }

    public record ProgressResponse(
            UUID patientId,
            String disclaimer,
            List<WeightPoint> weightSeries,
            List<BpPoint> bpSeries,
            List<GlucosePoint> glucoseSeries,
            List<DailyNutritionPoint> nutritionSeries
    ) {
    }
}
