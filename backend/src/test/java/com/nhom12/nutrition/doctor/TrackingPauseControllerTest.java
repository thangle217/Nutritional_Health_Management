package com.nhom12.nutrition.doctor;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.nhom12.nutrition.auth.AuthStore;
import com.nhom12.nutrition.auth.AuthTokens;
import com.nhom12.nutrition.auth.Role;
import com.nhom12.nutrition.doctor.dto.AssignmentResponse;
import com.nhom12.nutrition.doctor.dto.TrackingPauseResponse;
import com.nhom12.nutrition.shared.config.SecurityConfig;
import com.nhom12.nutrition.shared.error.GlobalExceptionHandler;
import java.time.Instant;
import java.time.LocalDate;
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

@WebMvcTest(controllers = {
        TrackingPauseController.class,
        HeadDoctorAssignmentController.class,
        DoctorDashboardController.class
})
@Import({GlobalExceptionHandler.class, SecurityConfig.class, CurrentActorProvider.class})
@ActiveProfiles("test")
class TrackingPauseControllerTest {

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
    private TrackingPauseService trackingPauseService;
    @MockitoBean
    private AssignmentService assignmentService;

    @Test
    @WithMockUser(username = PATIENT_ID, roles = "PATIENT")
    void patientCanCreateAndWithdrawPauseButCannotDecide() throws Exception {
        UUID pauseId = UUID.randomUUID();
        TrackingPauseResponse sample = new TrackingPauseResponse(
                pauseId,
                UUID.fromString(PATIENT_ID),
                1001L,
                "Nguyễn Văn A",
                UUID.randomUUID(),
                UUID.fromString(DOCTOR_ID),
                "BS. Trần B",
                LocalDate.of(2026, 12, 10),
                LocalDate.of(2026, 12, 12),
                "Đi công tác",
                UUID.fromString(PATIENT_ID),
                Instant.now(),
                TrackingPauseStatus.PENDING,
                null,
                null,
                null
        );
        when(trackingPauseService.createPause(any(), any())).thenReturn(sample);
        when(trackingPauseService.withdrawPause(pauseId, UUID.fromString(PATIENT_ID)))
                .thenReturn(sample);

        mockMvc.perform(post("/api/v1/tracking-pauses")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"startDate\":\"2026-12-10\",\"endDate\":\"2026-12-12\",\"reason\":\"Đi công tác\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(pauseId.toString()))
                .andExpect(jsonPath("$.status").value("PENDING"));

        mockMvc.perform(post("/api/v1/tracking-pauses/{id}/withdraw", pauseId))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/tracking-pauses/{id}/decision", pauseId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"decision\":\"APPROVED\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    @WithMockUser(username = DOCTOR_ID, roles = "DOCTOR")
    void doctorListPausesAndResumeEnforcesOwnership() throws Exception {
        UUID assignmentId = UUID.randomUUID();
        when(trackingPauseService.listDoctorPauses(UUID.fromString(DOCTOR_ID), TrackingPauseStatus.PENDING))
                .thenReturn(List.of());
        when(assignmentService.resumeAssignment(eq(assignmentId), eq(UUID.fromString(DOCTOR_ID)), eq(Role.DOCTOR), any()))
                .thenReturn(new AssignmentResponse(
                        assignmentId, UUID.fromString(PATIENT_ID), UUID.fromString(DOCTOR_ID),
                        UUID.fromString(HEAD_DOCTOR_ID), AssignmentStatus.TRACKING, (short) 2,
                        "Phục hồi", Instant.now(), null, UUID.randomUUID(), false
                ));

        mockMvc.perform(get("/api/v1/tracking-pauses").param("status", "PENDING"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isArray());

        mockMvc.perform(post("/api/v1/doctors/me/assignments/{id}/resume", assignmentId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Phục hồi\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("TRACKING"))
                .andExpect(jsonPath("$.activeSlot").value(2));

        UUID otherAssignmentId = UUID.randomUUID();
        when(assignmentService.resumeAssignment(eq(otherAssignmentId), eq(UUID.fromString(DOCTOR_ID)), eq(Role.DOCTOR), any()))
                .thenThrow(new AccessDeniedException("Không phụ trách"));

        mockMvc.perform(post("/api/v1/doctors/me/assignments/{id}/resume", otherAssignmentId))
                .andExpect(status().isForbidden());
    }
}
