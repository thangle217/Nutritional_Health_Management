package com.nhom12.nutrition.mealplan;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.nhom12.nutrition.auth.CurrentUser;
import com.nhom12.nutrition.auth.Role;
import com.nhom12.nutrition.communication.NotificationOutboxService;
import com.nhom12.nutrition.communication.NotificationOutboxService.Channel;
import com.nhom12.nutrition.communication.NotificationOutboxService.Source;
import com.nhom12.nutrition.shared.error.BusinessException;
import java.sql.ResultSet;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowCallbackHandler;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

@ExtendWith(MockitoExtension.class)
class MealplanPublishAndCloseTest {

    @Mock
    private JdbcTemplate jdbc;
    @Mock
    private PrescriptionProcedureService procedures;
    @Mock
    private NotificationOutboxService outbox;

    private MealplanModuleController controller;
    private UUID headDoctorId;

    @BeforeEach
    void setUp() {
        controller = new MealplanModuleController(jdbc, procedures, outbox);
        headDoctorId = UUID.randomUUID();
        CurrentUser headDoctor = new CurrentUser(headDoctorId, Role.HEAD_DOCTOR, null, headDoctorId);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(headDoctor, null, List.of())
        );
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void publishThrowsDetailedOverlapErrorForIssuedAndJournaledStoppedEarlyDays() throws Exception {
        UUID versionId = UUID.randomUUID();
        UUID prescriptionId = UUID.randomUUID();
        when(jdbc.queryForObject(
                "SELECT prescription_id FROM nutrition.prescription_version WHERE id=?",
                UUID.class,
                versionId
        )).thenReturn(prescriptionId);

        lenient().doNothing().when(jdbc).query(
                any(String.class),
                any(RowCallbackHandler.class),
                eq(versionId),
                eq(headDoctorId)
        );
        doAnswer(inv -> {
            RowCallbackHandler handler = inv.getArgument(1);
            ResultSet rs1 = mock(ResultSet.class);
            when(rs1.getObject("plan_date", LocalDate.class)).thenReturn(LocalDate.of(2026, 12, 30));
            when(rs1.getString("old_status")).thenReturn("STOPPED_EARLY");
            when(rs1.getBoolean("has_journal")).thenReturn(true);
            handler.processRow(rs1);

            ResultSet rs2 = mock(ResultSet.class);
            when(rs2.getObject("plan_date", LocalDate.class)).thenReturn(LocalDate.of(2026, 12, 31));
            when(rs2.getString("old_status")).thenReturn("ISSUED");
            when(rs2.getBoolean("has_journal")).thenReturn(false);
            handler.processRow(rs2);
            return null;
        }).when(jdbc).query(contains("applied_prescription_day"), any(RowCallbackHandler.class), eq(versionId));

        assertThatThrownBy(() -> controller.publish(versionId))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> {
                    BusinessException be = (BusinessException) ex;
                    assertThat(be.getCode()).isEqualTo("PRESCRIPTION_DATE_OVERLAP");
                    assertThat(be.getMessage())
                            .contains("30/12/2026")
                            .contains("đã có nhật ký theo phiếu dừng sớm trước đó")
                            .contains("31/12/2026")
                            .contains("đang hiệu lực");
                });

        verify(procedures, never()).publishPrescription(any(), any());
    }

    @Test
    void closeEnqueuesNotificationUsingActualPersistedStatus() {
        UUID prescriptionId = UUID.randomUUID();
        UUID patientId = UUID.randomUUID();
        when(jdbc.queryForList(
                "SELECT patient_id, status FROM nutrition.prescription WHERE id = ?",
                prescriptionId
        )).thenReturn(List.of(Map.of("patient_id", patientId, "status", "CANCELLED")));

        controller.close(
                prescriptionId,
                new MealplanModuleController.CloseRequest("STOPPED_EARLY", "Đổi thực đơn ngay ngày đầu", null)
        );

        verify(procedures).closeOrStopPrescription(
                prescriptionId,
                headDoctorId,
                PrescriptionStatus.STOPPED_EARLY,
                "Đổi thực đơn ngay ngày đầu",
                null
        );
        verify(outbox).enqueue(
                patientId,
                Channel.IN_APP,
                "PRESCRIPTION_CLOSED:" + prescriptionId + ":CANCELLED",
                Source.WORKFLOW,
                prescriptionId
        );
    }
}
