package com.nhom12.nutrition.communication;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.nhom12.nutrition.auth.AuthStore;
import com.nhom12.nutrition.auth.AuthTokens;
import com.nhom12.nutrition.communication.dto.AppointmentResponse;
import com.nhom12.nutrition.communication.dto.SpecialistDirectoryItemResponse;
import com.nhom12.nutrition.doctor.CurrentActorProvider;
import com.nhom12.nutrition.doctor.dto.PageResponse;
import com.nhom12.nutrition.shared.config.SecurityConfig;
import com.nhom12.nutrition.shared.error.GlobalExceptionHandler;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(controllers = {
        AppointmentController.class,
        HeadDoctorAppointmentController.class,
        DoctorAppointmentController.class
})
@Import({GlobalExceptionHandler.class, SecurityConfig.class, CurrentActorProvider.class})
@ActiveProfiles("test")
class AppointmentControllerTest {

    private static final String PATIENT_ID = "11111111-1111-4111-8111-111111111111";
    private static final String DOCTOR_ID = "22222222-2222-4222-8222-222222222222";
    private static final String HEAD_DOCTOR_ID = "33333333-3333-4333-8333-333333333333";

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private AuthStore authStore;
    @MockitoBean
    private AuthTokens authTokens;
    @MockitoBean
    private AppointmentService appointmentService;

    @Test
    @WithMockUser(username = PATIENT_ID, roles = "PATIENT")
    void patientCanBrowseSpecialistsAndCreateAppointmentButNotManage() throws Exception {
        UUID apptId = UUID.randomUUID();
        when(appointmentService.listSpecialists()).thenReturn(List.of(
                new SpecialistDirectoryItemResponse(
                        UUID.fromString(DOCTOR_ID), "BS. Minh", "DOCTOR",
                        "Dinh dưỡng", "CK1", "5 năm", "ThS.BS", "02838123456"
                )
        ));
        when(appointmentService.createAppointment(eq(UUID.fromString(PATIENT_ID)), any()))
                .thenReturn(new AppointmentResponse(
                        apptId, UUID.fromString(PATIENT_ID), 1001L, "Nguyễn Văn A", null,
                        null, AppointmentRequestType.INITIAL_EXAM, null, null, "Tư vấn",
                        null, null, null, null, null, AppointmentStatus.REQUESTED, null, Instant.now()
                ));

        mockMvc.perform(get("/api/v1/appointments/specialists"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].fullName").value("BS. Minh"));

        mockMvc.perform(post("/api/v1/appointments")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"requestType\":\"INITIAL_EXAM\",\"patientReason\":\"Tư vấn\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("REQUESTED"));

        mockMvc.perform(get("/api/v1/head-doctor/appointments"))
                .andExpect(status().isForbidden());
    }

    @Test
    @WithMockUser(username = HEAD_DOCTOR_ID, roles = "HEAD_DOCTOR")
    void headDoctorCanListAndManageAppointments() throws Exception {
        UUID apptId = UUID.randomUUID();
        AppointmentResponse confirmed = new AppointmentResponse(
                apptId, UUID.fromString(PATIENT_ID), 1001L, "Nguyễn Văn A", "0901234567",
                null, AppointmentRequestType.FOLLOW_UP, null, null, "Tái khám",
                Instant.parse("2026-12-15T02:00:00Z"),
                Instant.parse("2026-12-15T02:30:00Z"),
                UUID.fromString(DOCTOR_ID), "BS. Minh", "02838123456",
                AppointmentStatus.CONFIRMED, "Đã xác nhận", Instant.now()
        );
        when(appointmentService.listForHeadDoctor(AppointmentStatus.REQUESTED, 0, 20))
                .thenReturn(new PageResponse<>(List.of(confirmed), 0, 20, 1L, 1));
        when(appointmentService.manageAppointment(eq(apptId), eq(UUID.fromString(HEAD_DOCTOR_ID)), any()))
                .thenReturn(confirmed);

        mockMvc.perform(get("/api/v1/head-doctor/appointments").param("status", "REQUESTED"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].id").value(apptId.toString()));

        mockMvc.perform(post("/api/v1/head-doctor/appointments/{id}/manage", apptId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"action\":\"CONFIRMED\",\"confirmedStart\":\"2026-12-15T02:00:00Z\",\"confirmedEnd\":\"2026-12-15T02:30:00Z\",\"confirmedDoctorId\":\"" + DOCTOR_ID + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CONFIRMED"));
    }

    @Test
    @WithMockUser(username = DOCTOR_ID, roles = "DOCTOR")
    void doctorCanViewAssignedAppointments() throws Exception {
        when(appointmentService.listForDoctor(UUID.fromString(DOCTOR_ID))).thenReturn(List.of());

        mockMvc.perform(get("/api/v1/doctors/me/appointments"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isArray());
    }
}
