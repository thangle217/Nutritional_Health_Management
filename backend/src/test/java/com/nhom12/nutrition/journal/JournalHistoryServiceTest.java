package com.nhom12.nutrition.journal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.nhom12.nutrition.auth.CurrentUser;
import com.nhom12.nutrition.auth.Role;
import com.nhom12.nutrition.mealplan.MealSlot;
import com.nhom12.nutrition.shared.error.BusinessException;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class JournalHistoryServiceTest {

    @Test
    void returnsDescendingHistoryDaysWithMealsAndTotalsForTrackingPatient() {
        JournalStore store = mock(JournalStore.class);
        Clock clock = Clock.fixed(Instant.parse("2026-12-29T10:00:00Z"), ZoneOffset.UTC);
        JournalService service = new JournalService(store, new ObjectMapper(), clock);

        UUID patientId = UUID.randomUUID();
        LocalDate d1 = LocalDate.of(2026, 12, 28);
        LocalDate d2 = LocalDate.of(2026, 12, 29);
        CurrentUser user = new CurrentUser(patientId, Role.PATIENT, patientId, null);

        when(store.findActiveAssignment(patientId)).thenReturn(Optional.of(new JournalStore.ActiveAssignment(UUID.randomUUID(), UUID.randomUUID(), "TRACKING")));
        when(store.findJournalHeadersBetween(eq(patientId), any(), any())).thenReturn(List.of(
                new JournalStore.JournalHeader(patientId, d2, null, "DRAFT", null),
                new JournalStore.JournalHeader(patientId, d1, null, "SUBMITTED", Instant.parse("2026-12-28T11:00:00Z"))
        ));
        when(store.findMealsBetween(eq(patientId), any(), any())).thenReturn(List.of(
                new JournalStore.MealRangeRow(d1, MealSlot.LUNCH, "AS_PLANNED", Instant.parse("2026-12-28T05:00:00Z"))
        ));
        when(store.findItemsBetween(eq(patientId), any(), any())).thenReturn(List.of(
                new JournalStore.ItemRangeRow(d1, new JournalDtos.JournalItemView(
                        UUID.randomUUID(), MealSlot.LUNCH, UUID.randomUUID(), "Cơm gạo lứt hấp",
                        new BigDecimal("150"), "G", new BigDecimal("166.5"), new BigDecimal("3.9"),
                        new BigDecimal("34.5"), new BigDecimal("1.4"), new BigDecimal("7.5")))
        ));
        when(store.findSummaryTotalsBetween(eq(patientId), any(), any())).thenReturn(Map.of(
                d1, new JournalStore.DailySummaryTotals(new BigDecimal("166.5"), new BigDecimal("3.9"),
                        new BigDecimal("34.5"), new BigDecimal("1.4"), new BigDecimal("7.5"), 1500)
        ));
        when(store.findAppliedTargetsBetween(eq(patientId), any(), any())).thenReturn(Map.of(d1, new BigDecimal("1650")));
        when(store.findLatestAssessmentsBetween(eq(patientId), any(), any())).thenReturn(Map.of());

        List<JournalDtos.JournalHistoryDayView> history = service.getHistory(user, d1, d2, null);

        assertThat(history).hasSize(2);
        assertThat(history.get(0).journalDate()).isEqualTo(d2);
        assertThat(history.get(1).journalDate()).isEqualTo(d1);
        assertThat(history.get(1).mealsCount()).isEqualTo(1);
        assertThat(history.get(1).totalWaterMl()).isEqualTo(1500);
        assertThat(history.get(1).meals().get(0).items().get(0).foodName()).isEqualTo("Cơm gạo lứt hấp");
    }

    @Test
    void blocksUnassignedDoctorFromReadingPatientHistory() {
        JournalStore store = mock(JournalStore.class);
        JournalService service = new JournalService(store, new ObjectMapper(), Clock.systemUTC());
        UUID doctorId = UUID.randomUUID();
        UUID patientId = UUID.randomUUID();
        CurrentUser doctor = new CurrentUser(doctorId, Role.DOCTOR, null, doctorId);

        when(store.isDoctorAssignedToPatient(doctorId, patientId)).thenReturn(false);

        assertThatThrownBy(() -> service.getHistory(doctor, null, null, patientId))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("không phụ trách");
    }
}
