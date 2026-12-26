package com.nhom12.nutrition.healthmetric;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.nhom12.nutrition.auth.CurrentUser;
import com.nhom12.nutrition.auth.Role;
import com.nhom12.nutrition.shared.error.BusinessException;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class HealthMetricAndThresholdTest {

    @Test
    void thresholdPriorityPrefersPatientOverConditionOverGeneral() {
        UUID patientId = UUID.randomUUID();
        UUID condId = UUID.randomUUID();
        var general = new ThresholdEvaluator.RuleCandidate(UUID.randomUUID(), "GEN", 1, null, null, null,
                List.of(new ThresholdEvaluator.Clause("SYSTOLIC", "GE", new BigDecimal("140"))));
        var condLow = new ThresholdEvaluator.RuleCandidate(UUID.randomUUID(), "COND2", 1, null, condId, 2,
                List.of(new ThresholdEvaluator.Clause("SYSTOLIC", "GE", new BigDecimal("135"))));
        var condHigh = new ThresholdEvaluator.RuleCandidate(UUID.randomUUID(), "COND1", 1, null, condId, 1,
                List.of(new ThresholdEvaluator.Clause("SYSTOLIC", "GE", new BigDecimal("130"))));
        var personal = new ThresholdEvaluator.RuleCandidate(UUID.randomUUID(), "PAT", 1, patientId, null, null,
                List.of(new ThresholdEvaluator.Clause("SYSTOLIC", "GE", new BigDecimal("125"))));

        assertThat(ThresholdEvaluator.selectApplicableRule(List.of(general, condLow, condHigh))).isEqualTo(condHigh);
        assertThat(ThresholdEvaluator.selectApplicableRule(List.of(general, condHigh, personal))).isEqualTo(personal);

        var redResult = ThresholdEvaluator.evaluate(VitalKind.BP, new BigDecimal("132"), new BigDecimal("85"),
                List.of(general, condHigh));
        assertThat(redResult.state()).isEqualTo("RED");
        assertThat(redResult.ruleId()).isEqualTo(condHigh.id());
    }

    @Test
    void rejectsInvalidBloodPressurePair() {
        assertThatThrownBy(() -> HealthMetricService.validateVitalInput(
                VitalKind.BP, "MMHG", new BigDecimal("80"), new BigDecimal("120")))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("tâm thu");
        assertThatThrownBy(() -> HealthMetricService.validateVitalInput(
                VitalKind.BP, "MMHG", new BigDecimal("120"), null))
                .isInstanceOf(BusinessException.class);
    }

    @Test
    void emailNotificationFailureDoesNotLoseVitalMeasurement() {
        HealthMetricStore store = mock(HealthMetricStore.class);
        Clock fixed = Clock.fixed(Instant.parse("2026-12-02T09:00:00Z"), ZoneOffset.UTC);
        HealthMetricService service = new HealthMetricService(store, fixed);

        UUID patientId = UUID.randomUUID();
        UUID measurementId = UUID.randomUUID();
        UUID assessmentId = UUID.randomUUID();
        UUID alertId = UUID.randomUUID();
        UUID doctorId = UUID.randomUUID();
        UUID assignmentId = UUID.randomUUID();

        when(store.hasActiveTrackingAssignment(patientId)).thenReturn(true);
        when(store.insertMeasurement(any(), any(), any(), any(), any(), any(), any(), any(), any()))
                .thenReturn(measurementId);
        when(store.findApplicableRules(any(), any(), any(), any(), any())).thenReturn(List.of(
                new ThresholdEvaluator.RuleCandidate(UUID.randomUUID(), "BP_RED", 1, null, null, null,
                        List.of(new ThresholdEvaluator.Clause("SYSTOLIC", "GE", new BigDecimal("140"))))));
        when(store.insertVitalAssessment(any(), any(), any(), any(), any())).thenReturn(assessmentId);
        when(store.findActiveAssignment(patientId)).thenReturn(Optional.of(new HealthMetricStore.ActiveAssignment(assignmentId, doctorId)));
        when(store.createRedAlert(any(), any(), any(), any(), any())).thenReturn(alertId);
        doThrow(new RuntimeException("SMTP down")).when(store).queueRedAlertNotifications(doctorId, alertId);
        when(store.findMeasurementById(measurementId)).thenReturn(Optional.of(
                new VitalDtos.VitalMeasurementView(measurementId, patientId, VitalKind.BP, fixed.instant(), fixed.instant(),
                        "MMHG", "RESTING", new BigDecimal("150"), new BigDecimal("95"), null, null, null, null, alertId)));

        CurrentUser patient = new CurrentUser(patientId, Role.PATIENT, patientId, null);
        var saved = service.recordMeasurement(patient, new VitalDtos.CreateVitalRequest(
                VitalKind.BP, fixed.instant(), "MMHG", "RESTING",
                new BigDecimal("150"), new BigDecimal("95"), null, null));

        assertThat(saved.id()).isEqualTo(measurementId);
        assertThat(saved.redAlertId()).isEqualTo(alertId);
    }

    @Test
    void convertsGlucoseUnitsAutomaticallyAndDetectsEmergencyThresholds() {
        var fastingRule = new ThresholdEvaluator.RuleCandidate(
                UUID.randomUUID(), "GLUCOSE_GLOBAL_FASTING", 1, null, null, null, "MMOL_L",
                List.of(
                        new ThresholdEvaluator.Clause("GLUCOSE", "GE", new BigDecimal("7.000")),
                        new ThresholdEvaluator.Clause("GLUCOSE", "LT", new BigDecimal("3.900"))
                ));
        // 350 mg/dL ~= 19.42 mmol/L -> RED + emergency critical
        var highResult = ThresholdEvaluator.evaluate(VitalKind.GLUCOSE, "MG_DL", new BigDecimal("350"), null, List.of(fastingRule));
        assertThat(highResult.state()).isEqualTo("RED");
        assertThat(ThresholdEvaluator.isEmergencyCritical(VitalKind.GLUCOSE, "MG_DL", new BigDecimal("350"), null)).isTrue();

        // 45 mg/dL ~= 2.50 mmol/L -> RED + emergency critical
        var lowResult = ThresholdEvaluator.evaluate(VitalKind.GLUCOSE, "MG_DL", new BigDecimal("45"), null, List.of(fastingRule));
        assertThat(lowResult.state()).isEqualTo("RED");
        assertThat(ThresholdEvaluator.isEmergencyCritical(VitalKind.GLUCOSE, "MG_DL", new BigDecimal("45"), null)).isTrue();

        // 100 mg/dL ~= 5.55 mmol/L -> WITHIN_CONFIG, not emergency
        var normalResult = ThresholdEvaluator.evaluate(VitalKind.GLUCOSE, "MG_DL", new BigDecimal("100"), null, List.of(fastingRule));
        assertThat(normalResult.state()).isEqualTo("WITHIN_CONFIG");
        assertThat(ThresholdEvaluator.isEmergencyCritical(VitalKind.GLUCOSE, "MG_DL", new BigDecimal("100"), null)).isFalse();

        // BP 185/120 -> emergency critical
        assertThat(ThresholdEvaluator.isEmergencyCritical(VitalKind.BP, "MMHG", new BigDecimal("185"), new BigDecimal("120"))).isTrue();
        assertThat(ThresholdEvaluator.isEmergencyCritical(VitalKind.BP, "MMHG", new BigDecimal("135"), new BigDecimal("85"))).isFalse();
    }

    @Test
    void rejectsOutOfPhysiologicalRangeAndEqualBloodPressure() {
        assertThatThrownBy(() -> HealthMetricService.validateVitalInput(
                VitalKind.BP, "MMHG", new BigDecimal("120"), new BigDecimal("120")))
                .isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> HealthMetricService.validateVitalInput(
                VitalKind.BP, "MMHG", new BigDecimal("999"), new BigDecimal("80")))
                .isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> HealthMetricService.validateVitalInput(
                VitalKind.GLUCOSE, "MMOL_L", new BigDecimal("60"), null))
                .isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> HealthMetricService.validateVitalInput(
                VitalKind.GLUCOSE, "MG_DL", new BigDecimal("10"), null))
                .isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> HealthMetricService.validateVitalInput(
                VitalKind.WEIGHT, "KG", new BigDecimal("900"), null))
                .isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> HealthMetricService.validateVitalInput(
                VitalKind.WEIGHT, "KG", new BigDecimal("60"), null, new BigDecimal("30")))
                .isInstanceOf(BusinessException.class);
    }

    @Test
    void blocksLimitedPatientFromRecordingMetricsOrViewingProgress() {
        HealthMetricStore store = mock(HealthMetricStore.class);
        HealthMetricService service = new HealthMetricService(store, Clock.systemUTC());
        UUID patientId = UUID.randomUUID();
        CurrentUser limited = new CurrentUser(patientId, Role.PATIENT, patientId, null);

        when(store.hasActiveTrackingAssignment(patientId)).thenReturn(false);
        when(store.hasAnyAssignment(patientId)).thenReturn(false);

        assertThatThrownBy(() -> service.recordMeasurement(limited, new VitalDtos.CreateVitalRequest(
                VitalKind.WEIGHT, Instant.now(), "KG", "MORNING", new BigDecimal("65"), null, null, null)))
                .isInstanceOf(BusinessException.class)
                .hasFieldOrPropertyWithValue("code", "PORTAL_LIMITED");
        assertThatThrownBy(() -> service.getMyProgress(limited, 30))
                .isInstanceOf(BusinessException.class)
                .hasFieldOrPropertyWithValue("code", "PORTAL_LIMITED");
    }
}
