package com.nhom12.nutrition.communication;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.nhom12.nutrition.alert.AlertDtos;
import com.nhom12.nutrition.alert.AlertService;
import com.nhom12.nutrition.alert.AlertStatus;
import com.nhom12.nutrition.alert.AlertStore;
import com.nhom12.nutrition.auth.CurrentUser;
import com.nhom12.nutrition.auth.Role;
import com.nhom12.nutrition.communication.NotificationOutboxService.Channel;
import com.nhom12.nutrition.communication.NotificationOutboxService.Source;
import com.nhom12.nutrition.journal.JournalDtos;
import com.nhom12.nutrition.journal.JournalService;
import com.nhom12.nutrition.journal.JournalStore;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class WorkflowNotificationsTest {

    @Mock
    private JournalStore journalStore;
    @Mock
    private AlertStore alertStore;
    @Mock
    private NotificationOutboxService outbox;

    @Test
    void journalCorrectionRequestAndReviewEmitNotifications() {
        JournalService journalService = new JournalService(journalStore, new ObjectMapper(), outbox);
        UUID patientId = UUID.randomUUID();
        UUID doctorId = UUID.randomUUID();
        UUID headDoctorId = UUID.randomUUID();
        UUID reqId = UUID.randomUUID();
        LocalDate oldDate = LocalDate.of(2020, 1, 1);

        CurrentUser patient = new CurrentUser(patientId, Role.PATIENT, patientId, null);
        CurrentUser headDoctor = new CurrentUser(headDoctorId, Role.HEAD_DOCTOR, null, headDoctorId);

        JournalDtos.CorrectionRequestView openView = new JournalDtos.CorrectionRequestView(
                reqId, patientId, "BN A", oldDate, "Quên ghi bữa tối",
                new ObjectMapper().createObjectNode().put("note", "fix"),
                Instant.now(), "OPEN", null, null, null
        );
        JournalDtos.CorrectionRequestView approvedView = new JournalDtos.CorrectionRequestView(
                reqId, patientId, "BN A", oldDate, "Quên ghi bữa tối",
                new ObjectMapper().createObjectNode().put("note", "fix"),
                Instant.now(), "APPROVED", headDoctorId, Instant.now(), "Đã xác nhận"
        );

        when(journalStore.findActiveAssignment(patientId))
                .thenReturn(Optional.of(new JournalStore.ActiveAssignment(UUID.randomUUID(), doctorId, "TRACKING")));
        when(journalStore.insertCorrectionRequest(any(), any(), any(), any())).thenReturn(reqId);
        when(journalStore.findCorrectionRequestById(reqId))
                .thenReturn(Optional.of(openView))
                .thenReturn(Optional.of(openView))
                .thenReturn(Optional.of(approvedView));

        journalService.createCorrectionRequest(
                patient,
                oldDate,
                new JournalDtos.CorrectionRequestCreate("Quên ghi bữa tối", new ObjectMapper().createObjectNode().put("kcal", 500))
        );
        verify(outbox).enqueue(doctorId, Channel.IN_APP, "CORRECTION_REQUESTED:" + reqId, Source.WORKFLOW, reqId);

        journalService.reviewCorrectionRequest(
                headDoctor,
                reqId,
                new JournalDtos.CorrectionRequestReview("APPROVED", "Đã xác nhận")
        );
        verify(outbox).enqueue(patientId, Channel.IN_APP, "CORRECTION_APPROVED:" + reqId, Source.WORKFLOW, reqId);
        verify(outbox).enqueue(doctorId, Channel.IN_APP, "CORRECTION_APPROVED:" + reqId, Source.WORKFLOW, reqId);

        UUID req2Id = UUID.randomUUID();
        JournalDtos.CorrectionRequestView open2 = new JournalDtos.CorrectionRequestView(
                req2Id, patientId, "BN A", oldDate, "Sai món",
                new ObjectMapper().createObjectNode().put("note", "x"),
                Instant.now(), "OPEN", null, null, null
        );
        JournalDtos.CorrectionRequestView rejected2 = new JournalDtos.CorrectionRequestView(
                req2Id, patientId, "BN A", oldDate, "Sai món",
                new ObjectMapper().createObjectNode().put("note", "x"),
                Instant.now(), "REJECTED", doctorId, Instant.now(), "Thiếu minh chứng"
        );
        CurrentUser doctor = new CurrentUser(doctorId, Role.DOCTOR, null, doctorId);
        when(journalStore.isDoctorAssignedToPatient(doctorId, patientId)).thenReturn(true);
        when(journalStore.findCorrectionRequestById(req2Id))
                .thenReturn(Optional.of(open2))
                .thenReturn(Optional.of(rejected2));

        journalService.reviewCorrectionRequest(
                doctor,
                req2Id,
                new JournalDtos.CorrectionRequestReview("REJECTED", "Thiếu minh chứng")
        );
        verify(outbox).enqueue(patientId, Channel.IN_APP, "CORRECTION_REJECTED:" + req2Id, Source.WORKFLOW, req2Id);
    }

    @Test
    void alertAcknowledgeAndResolveNotifyPatient() {
        AlertService alertService = new AlertService(alertStore, outbox);
        UUID patientId = UUID.randomUUID();
        UUID doctorId = UUID.randomUUID();
        UUID alertId = UUID.randomUUID();
        CurrentUser doctor = new CurrentUser(doctorId, Role.DOCTOR, null, doctorId);
        Instant now = Instant.now();

        AlertDtos.AlertView openAlert = new AlertDtos.AlertView(
                alertId, patientId, "BN A", UUID.randomUUID(), "RED", AlertStatus.OPEN,
                LocalDate.now(), now, now.plusSeconds(3600), now.plusSeconds(7200),
                null, null, null, null, null, false, false, "Huyết áp cao", "disclaimer"
        );
        AlertDtos.AlertView ackAlert = new AlertDtos.AlertView(
                alertId, patientId, "BN A", openAlert.assignmentId(), "RED", AlertStatus.ACKNOWLEDGED,
                LocalDate.now(), now, now.plusSeconds(3600), now.plusSeconds(7200),
                now, doctorId, null, null, null, false, false, "Huyết áp cao", "disclaimer"
        );
        AlertDtos.AlertView resolvedAlert = new AlertDtos.AlertView(
                alertId, patientId, "BN A", openAlert.assignmentId(), "RED", AlertStatus.RESOLVED,
                LocalDate.now(), now, now.plusSeconds(3600), now.plusSeconds(7200),
                now, doctorId, now, doctorId, "Đã tư vấn nghỉ ngơi", false, false, "Huyết áp cao", "disclaimer"
        );

        when(alertStore.isDoctorAssignedToPatient(doctorId, patientId)).thenReturn(true);
        when(alertStore.findAlertById(any(), any()))
                .thenReturn(Optional.of(openAlert))
                .thenReturn(Optional.of(ackAlert))
                .thenReturn(Optional.of(ackAlert))
                .thenReturn(Optional.of(resolvedAlert));

        alertService.acknowledgeAlert(doctor, alertId);
        verify(outbox).enqueue(patientId, Channel.IN_APP, "ALERT_ACKNOWLEDGED:" + alertId, Source.ALERT, alertId);

        alertService.resolveAlert(doctor, alertId, new AlertDtos.ResolveAlertRequest("Đã tư vấn nghỉ ngơi"));
        verify(outbox).enqueue(patientId, Channel.IN_APP, "ALERT_RESOLVED:" + alertId, Source.ALERT, alertId);
    }

    @Test
    void approvedJournalCorrectionAppliesAddWaterAndAddMealItem() {
        JournalService journalService = new JournalService(journalStore, new ObjectMapper(), outbox);
        UUID patientId = UUID.randomUUID();
        UUID doctorId = UUID.randomUUID();
        LocalDate oldDate = LocalDate.of(2020, 1, 5);
        CurrentUser doctor = new CurrentUser(doctorId, Role.DOCTOR, null, doctorId);
        when(journalStore.isDoctorAssignedToPatient(doctorId, patientId)).thenReturn(true);

        // Case 1: addWaterMl appends to existing water entries
        UUID waterReqId = UUID.randomUUID();
        ObjectMapper om = new ObjectMapper();
        var waterChange = om.createObjectNode().put("summary", "Thêm 250ml nước").put("addWaterMl", 250);
        JournalDtos.CorrectionRequestView waterOpen = new JournalDtos.CorrectionRequestView(
                waterReqId, patientId, "BN A", oldDate, "Quên ghi nước", waterChange, Instant.now(), "OPEN", null, null, null);
        JournalDtos.CorrectionRequestView waterApproved = new JournalDtos.CorrectionRequestView(
                waterReqId, patientId, "BN A", oldDate, "Quên ghi nước", waterChange, Instant.now(), "APPROVED", doctorId, Instant.now(), "OK");
        when(journalStore.findCorrectionRequestById(waterReqId))
                .thenReturn(Optional.of(waterOpen))
                .thenReturn(Optional.of(waterApproved));
        when(journalStore.findWaterEntries(patientId, oldDate))
                .thenReturn(List.of(new JournalDtos.WaterEntryView(UUID.randomUUID(), 200, Instant.now())));

        journalService.reviewCorrectionRequest(
                doctor, waterReqId, new JournalDtos.CorrectionRequestReview("APPROVED", "OK"));
        verify(journalStore).replaceWaterEntries(patientId, oldDate, List.of(200, 250));

        // Case 2: addMealItem appends meal item via replaceMealsAndItems
        UUID mealReqId = UUID.randomUUID();
        var mealChange = om.createObjectNode().put("summary", "Thêm bữa trưa");
        mealChange.putObject("addMealItem")
                .put("slot", "LUNCH")
                .put("foodName", "Cơm gạo lứt")
                .put("quantity", 1)
                .put("unit", "chén")
                .put("kcal", 200);
        JournalDtos.CorrectionRequestView mealOpen = new JournalDtos.CorrectionRequestView(
                mealReqId, patientId, "BN A", oldDate, "Quên ghi cơm", mealChange, Instant.now(), "OPEN", null, null, null);
        JournalDtos.CorrectionRequestView mealApproved = new JournalDtos.CorrectionRequestView(
                mealReqId, patientId, "BN A", oldDate, "Quên ghi cơm", mealChange, Instant.now(), "APPROVED", doctorId, Instant.now(), "OK");
        when(journalStore.findCorrectionRequestById(mealReqId))
                .thenReturn(Optional.of(mealOpen))
                .thenReturn(Optional.of(mealApproved));
        when(journalStore.findMeals(patientId, oldDate)).thenReturn(List.of());
        when(journalStore.findItems(patientId, oldDate)).thenReturn(List.of());

        journalService.reviewCorrectionRequest(
                doctor, mealReqId, new JournalDtos.CorrectionRequestReview("APPROVED", "OK"));
        verify(journalStore).replaceMealsAndItems(eq(patientId), eq(oldDate), any());
    }
}
