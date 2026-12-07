package com.nhom12.nutrition.intake;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.nhom12.nutrition.auth.AuthStore;
import com.nhom12.nutrition.auth.AuthTokens;
import com.nhom12.nutrition.doctor.CurrentActorProvider;
import com.nhom12.nutrition.doctor.dto.PageResponse;
import com.nhom12.nutrition.intake.dto.DoctorOptionResponse;
import com.nhom12.nutrition.intake.dto.IntakeResponse;
import com.nhom12.nutrition.patient.IntakeStatus;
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
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(controllers = {PatientIntakeController.class, HeadDoctorIntakeController.class})
@Import({GlobalExceptionHandler.class, SecurityConfig.class, CurrentActorProvider.class})
@ActiveProfiles("test")
class IntakeControllerTest {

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
    private IntakeService intakeService;

    @Test
    void unauthenticatedRequestReturns401ApiError() throws Exception {
        mockMvc.perform(get("/api/v1/intake-requests"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.code").value("UNAUTHORIZED"));
    }

    @Test
    @WithMockUser(username = DOCTOR_ID, roles = "DOCTOR")
    void doctorCannotCallPatientIntakeEndpoints() throws Exception {
        mockMvc.perform(get("/api/v1/intake-requests"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
    }

    @Test
    @WithMockUser(username = PATIENT_ID, roles = "PATIENT")
    void patientCannotCallHeadDoctorIntakes() throws Exception {
        mockMvc.perform(get("/api/v1/head-doctor/intakes"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
    }

    @Test
    @WithMockUser(username = PATIENT_ID, roles = "PATIENT")
    void validationErrorReturns400WithFieldErrors() throws Exception {
        mockMvc.perform(post("/api/v1/intake-requests")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"submitNow\":false}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.fieldErrors.previouslyExaminedHere").isNotEmpty());
    }

    @Test
    @WithMockUser(username = PATIENT_ID, roles = "PATIENT")
    void idorGetOtherPatientIntakeReturns403() throws Exception {
        UUID otherIntakeId = UUID.randomUUID();
        when(intakeService.getMyIntake(otherIntakeId, UUID.fromString(PATIENT_ID)))
                .thenThrow(new AccessDeniedException("Không có quyền"));

        mockMvc.perform(get("/api/v1/intake-requests/{id}", otherIntakeId))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
    }

    @Test
    @WithMockUser(username = HEAD_DOCTOR_ID, roles = "HEAD_DOCTOR")
    void headDoctorCanListAndReviewIntakes() throws Exception {
        UUID intakeId = UUID.randomUUID();
        IntakeResponse response = new IntakeResponse(
                intakeId,
                UUID.fromString(PATIENT_ID),
                "Nguyễn Văn A",
                1001L,
                true,
                null,
                null,
                "HS-123",
                "Đầy đủ",
                IntakeStatus.VERIFIED,
                Instant.now(),
                UUID.fromString(HEAD_DOCTOR_ID),
                Instant.now(),
                "Đã duyệt",
                List.of()
        );
        when(intakeService.listIntakesForHeadDoctor(IntakeStatus.SUBMITTED, 0, 20))
                .thenReturn(new PageResponse<>(List.of(response), 0, 20, 1L, 1));
        when(intakeService.reviewIntake(eq(intakeId), eq(UUID.fromString(HEAD_DOCTOR_ID)), any()))
                .thenReturn(response);

        mockMvc.perform(get("/api/v1/head-doctor/intakes").param("status", "SUBMITTED"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].id").value(intakeId.toString()))
                .andExpect(jsonPath("$.content[0].patientFullName").value("Nguyễn Văn A"))
                .andExpect(jsonPath("$.totalElements").value(1));

        mockMvc.perform(post("/api/v1/head-doctor/intakes/{id}/review", intakeId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"decision\":\"VERIFIED\",\"response\":\"Đã duyệt\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("VERIFIED"));
    }

    @Test
    @WithMockUser(username = PATIENT_ID, roles = "PATIENT")
    void patientCanListDoctorOptions() throws Exception {
        UUID docId = UUID.fromString(DOCTOR_ID);
        when(intakeService.listDoctorOptions())
                .thenReturn(List.of(new DoctorOptionResponse(docId, "BS. Trần B", "Dinh dưỡng lâm sàng")));

        mockMvc.perform(get("/api/v1/intake-requests/doctors"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].doctorId").value(DOCTOR_ID))
                .andExpect(jsonPath("$[0].fullName").value("BS. Trần B"));
    }
}
