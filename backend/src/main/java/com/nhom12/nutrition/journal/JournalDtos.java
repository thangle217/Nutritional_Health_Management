package com.nhom12.nutrition.journal;

import com.fasterxml.jackson.databind.JsonNode;
import com.nhom12.nutrition.mealplan.MealSlot;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class JournalDtos {

    private JournalDtos() {
    }

    public record JournalItemInput(
            UUID foodVersionId,
            @NotBlank String foodName,
            @NotNull @DecimalMin(value = "0.001") BigDecimal quantity,
            @NotBlank String unit,
            @DecimalMin(value = "0") BigDecimal kcal,
            @DecimalMin(value = "0") BigDecimal proteinG,
            @DecimalMin(value = "0") BigDecimal carbG,
            @DecimalMin(value = "0") BigDecimal fatG,
            @DecimalMin(value = "0") BigDecimal sodiumMg
    ) {
    }

    public record MealInput(
            @NotNull MealSlot slot,
            @NotBlank @Pattern(regexp = "AS_PLANNED|DIFFERENT|SKIPPED") String outcome,
            @Valid List<JournalItemInput> items
    ) {
    }

    public record WaterInput(
            @NotNull @Min(1) Integer quantityMl
    ) {
    }

    public record UpsertJournalRequest(
            @Valid List<MealInput> meals,
            @Valid List<WaterInput> waterEntries,
            String revisionReason
    ) {
    }

    public record SubmitJournalRequest(
            boolean confirmMissingMeals
    ) {
    }

    public record CorrectionRequestCreate(
            @NotBlank String patientReason,
            @NotNull JsonNode proposedChange
    ) {
    }

    public record CorrectionRequestReview(
            @NotBlank @Pattern(regexp = "APPROVED|REJECTED") String decision,
            @NotBlank String response
    ) {
    }

    public record JournalItemView(
            UUID id,
            MealSlot slot,
            UUID foodVersionId,
            String foodName,
            BigDecimal quantity,
            String unit,
            BigDecimal kcal,
            BigDecimal proteinG,
            BigDecimal carbG,
            BigDecimal fatG,
            BigDecimal sodiumMg
    ) {
    }

    public record MealView(
            MealSlot slot,
            String outcome,
            Instant recordedAt,
            List<JournalItemView> items
    ) {
    }

    public record WaterEntryView(
            UUID id,
            int quantityMl,
            Instant recordedAt
    ) {
    }

    public record CalorieAssessmentView(
            UUID id,
            String state,
            BigDecimal actualKcal,
            BigDecimal targetKcal,
            BigDecimal deviationPercent,
            String reason,
            Instant assessedAt
    ) {
    }

    public record RevisionView(
            UUID id,
            UUID editorId,
            Instant changedAt,
            String reason,
            JsonNode beforeSummary,
            JsonNode afterSummary
    ) {
    }

    public record DailyJournalResponse(
            UUID patientId,
            LocalDate journalDate,
            UUID appliedDayId,
            String state,
            Instant submittedAt,
            Instant editDeadline,
            boolean editable,
            BigDecimal totalKcal,
            BigDecimal targetKcal,
            BigDecimal proteinG,
            BigDecimal carbG,
            BigDecimal fatG,
            BigDecimal sodiumMg,
            int totalWaterMl,
            List<MealSlot> missingSlots,
            List<MealView> meals,
            List<WaterEntryView> waterEntries,
            CalorieAssessmentView calorieAssessment,
            List<RevisionView> revisions,
            boolean pausedDay
    ) {
    }

    public record SubmitJournalResponse(
            DailyJournalResponse journal,
            boolean yellowAlertTriggered,
            UUID yellowAlertId,
            boolean chatCardCreated,
            List<MealSlot> missingSlotsWarning
    ) {
    }

    public record CorrectionRequestView(
            UUID id,
            UUID patientId,
            String patientName,
            LocalDate journalDate,
            String patientReason,
            JsonNode proposedChange,
            Instant createdAt,
            String status,
            UUID reviewedBy,
            Instant reviewedAt,
            String response
    ) {
    }

    public record JournalHistoryDayView(
            LocalDate journalDate,
            String state,
            Instant submittedAt,
            boolean editable,
            int mealsCount,
            BigDecimal totalKcal,
            BigDecimal targetKcal,
            BigDecimal proteinG,
            BigDecimal carbG,
            BigDecimal fatG,
            BigDecimal sodiumMg,
            int totalWaterMl,
            String calorieState,
            BigDecimal deviationPercent,
            List<MealView> meals
    ) {
    }

    public record TodaySummaryResponse(
            LocalDate date,
            String journalState,
            int recordedMealsCount,
            int totalMealSlots,
            BigDecimal totalKcal,
            BigDecimal targetKcal,
            int totalWaterMl,
            String calorieState,
            BigDecimal deviationPercent,
            boolean withinEditWindow,
            int requiredVitalsCount
    ) {
    }
}
