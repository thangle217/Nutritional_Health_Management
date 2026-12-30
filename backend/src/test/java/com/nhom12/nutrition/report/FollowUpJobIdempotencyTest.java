package com.nhom12.nutrition.report;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class FollowUpJobIdempotencyTest {

    @Test
    void br06SkipsApprovedPausedDaysAndDeduplicatesReruns() {
        FollowUpJobStore store = mock(FollowUpJobStore.class);
        Clock fixed = Clock.fixed(Instant.parse("2026-12-10T01:00:00Z"), ZoneOffset.UTC);
        FollowUpJobService service = new FollowUpJobService(store, fixed);

        UUID assignmentId = UUID.randomUUID();
        UUID patientId = UUID.randomUUID();
        UUID doctorId = UUID.randomUUID();
        Instant started = Instant.parse("2026-11-20T00:00:00Z");

        when(store.startOperationRun(anyString(), anyString())).thenReturn(1L, 2L);
        when(store.findActiveTrackingAssignments()).thenReturn(List.of(
                new FollowUpJobStore.TrackingAssignment(assignmentId, patientId, doctorId, started)));
        // Yesterday (2026-12-09) is NOT paused, 2026-12-08 IS paused APPROVED, 2026-12-07 is NOT paused, 2026-12-06 is compliant
        when(store.isDateApprovedPaused(patientId, LocalDate.of(2026, 12, 9))).thenReturn(false);
        when(store.isDateApprovedPaused(patientId, LocalDate.of(2026, 12, 8))).thenReturn(true);
        when(store.isDateApprovedPaused(patientId, LocalDate.of(2026, 12, 7))).thenReturn(false);
        when(store.isDateApprovedPaused(patientId, LocalDate.of(2026, 12, 6))).thenReturn(false);

        when(store.findDayCompliance(patientId, LocalDate.of(2026, 12, 9)))
                .thenReturn(FollowUpJobStore.DayComplianceStatus.NOT_STARTED);
        when(store.findDayCompliance(patientId, LocalDate.of(2026, 12, 7)))
                .thenReturn(FollowUpJobStore.DayComplianceStatus.INCOMPLETE);
        when(store.findDayCompliance(patientId, LocalDate.of(2026, 12, 6)))
                .thenReturn(FollowUpJobStore.DayComplianceStatus.COMPLIANT);

        Set<String> dedupeKeys = new HashSet<>();
        when(store.insertFollowUpEventIfAbsent(any(), any(), any(), any(), anyString(), anyString(), any(), any(), any()))
                .thenAnswer(inv -> dedupeKeys.add(inv.getArgument(5)));

        var firstRun = service.runComplianceSweep(LocalDate.of(2026, 12, 10));
        var secondRun = service.runComplianceSweep(LocalDate.of(2026, 12, 10));

        // Exactly 2 missed non-paused days -> Day 2 event created once; Day 3 & Day 6 NOT triggered; rerun creates 0 duplicates
        assertThat(firstRun.eventsCreated()).isEqualTo(1);
        assertThat(secondRun.eventsCreated()).isZero();
        verify(store, never()).autoSuspendAssignment(any(), any(), any());
    }

    @Test
    void br07IsIdempotentAcrossDuplicateRuns() {
        FollowUpJobStore store = mock(FollowUpJobStore.class);
        Clock fixed = Clock.fixed(Instant.parse("2026-12-10T01:00:00Z"), ZoneOffset.UTC);
        FollowUpJobService service = new FollowUpJobService(store, fixed);

        UUID prescId = UUID.randomUUID();
        UUID patientId = UUID.randomUUID();
        UUID assignId = UUID.randomUUID();
        UUID doctorId = UUID.randomUUID();
        LocalDate endDate = LocalDate.of(2026, 12, 13);

        when(store.startOperationRun(anyString(), anyString())).thenReturn(10L, 11L);
        when(store.findPrescriptionsExpiringOn(eq(endDate))).thenReturn(List.of(
                new FollowUpJobStore.ExpiringPrescription(prescId, patientId, assignId, doctorId, endDate)));

        Set<String> keys = new HashSet<>();
        when(store.insertFollowUpEventIfAbsent(any(), any(), any(), any(), anyString(), anyString(), any(), any(), any()))
                .thenAnswer(inv -> keys.add(inv.getArgument(5)));

        var run1 = service.runPrescriptionExpirySweep(LocalDate.of(2026, 12, 10));
        var run2 = service.runPrescriptionExpirySweep(LocalDate.of(2026, 12, 10));

        assertThat(run1.eventsCreated()).isEqualTo(1);
        assertThat(run2.eventsCreated()).isZero();
        verify(store, org.mockito.Mockito.times(2)).expireOverduePrescriptions(LocalDate.of(2026, 12, 10));
    }
}
