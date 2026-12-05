package com.nhom12.nutrition.doctor;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.nhom12.nutrition.auth.AuthStore;
import com.nhom12.nutrition.auth.AuthTokens;
import com.nhom12.nutrition.auth.CurrentUser;
import com.nhom12.nutrition.auth.Role;
import com.nhom12.nutrition.doctor.dto.ActiveAssignmentItemResponse;
import com.nhom12.nutrition.doctor.dto.AssignmentCandidateResponse;
import com.nhom12.nutrition.doctor.dto.AssignmentResponse;
import com.nhom12.nutrition.doctor.dto.DoctorDashboardResponse;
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
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(controllers = {HeadDoctorAssignmentController.class, DoctorDashboardController.class})
@Import({GlobalExceptionHandler.class, SecurityConfig.class, CurrentActorProvider.class})
@ActiveProfiles("test")
class AssignmentControllerTest {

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
    private AssignmentService assignmentService;

    @Test
    @WithMockUser(username = DOCTOR_ID, roles = "DOCTOR")
    void doctorCannotAssignPatients() throws Exception {
        mockMvc.perform(post("/api/v1/head-doctor/assignments")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"patientId\":\"" + PATIENT_ID + "\",\"doctorId\":\"" + DOCTOR_ID + "\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
    }

    @Test
    @WithMockUser(username = PATIENT_ID, roles = "PATIENT")
    void patientCannotAccessHeadDoctorOrDoctorEndpoints() throws Exception {
        mockMvc.perform(get("/api/v1/head-doctor/doctors-load"))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/doctors/me/dashboard"))
                .andExpect(status().isForbidden());
    }

    @Test
    @WithMockUser(username = HEAD_DOCTOR_ID, roles = "HEAD_DOCTOR")
    void headDoctorAssignReturns201() throws Exception {
        UUID assignmentId = UUID.randomUUID();
        UUID conversationId = UUID.randomUUID();
        AssignmentResponse response = new AssignmentResponse(
                assignmentId,
                UUID.fromString(PATIENT_ID),
                UUID.fromString(DOCTOR_ID),
                UUID.fromString(HEAD_DOCTOR_ID),
                AssignmentStatus.TRACKING,
                (short) 1,
                "Phân công",
                Instant.now(),
                null,
                conversationId,
                false
        );
        when(assignmentService.assignOrTransfer(any(), eq(UUID.fromString(HEAD_DOCTOR_ID))))
                .thenReturn(response);

        mockMvc.perform(post("/api/v1/head-doctor/assignments")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"patientId\":\"" + PATIENT_ID + "\",\"doctorId\":\"" + DOCTOR_ID + "\",\"reason\":\"Phân công\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(assignmentId.toString()))
                .andExpect(jsonPath("$.activeSlot").value(1))
                .andExpect(jsonPath("$.status").value("TRACKING"))
                .andExpect(jsonPath("$.conversationId").value(conversationId.toString()));
    }

    @Test
    @WithMockUser(username = DOCTOR_ID, roles = "DOCTOR")
    void doctorCanViewOwnDashboard() throws Exception {
        when(assignmentService.getMyDashboard(UUID.fromString(DOCTOR_ID)))
                .thenReturn(new DoctorDashboardResponse(UUID.fromString(DOCTOR_ID), 12L, 30, 2L, "12/30"));

        mockMvc.perform(get("/api/v1/doctors/me/dashboard"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.trackingCount").value(12))
                .andExpect(jsonPath("$.maxSlots").value(30))
                .andExpect(jsonPath("$.capacityLabel").value("12/30"));
    }

    @Test
    void jwtCurrentUserPrincipalWorksForHeadDoctorLoadEndpoint() throws Exception {
        UUID headDoctorUuid = UUID.fromString(HEAD_DOCTOR_ID);
        CurrentUser principal = new CurrentUser(headDoctorUuid, Role.HEAD_DOCTOR, null, headDoctorUuid);
        var auth = UsernamePasswordAuthenticationToken.authenticated(
                principal,
                null,
                List.of(new SimpleGrantedAuthority("ROLE_HEAD_DOCTOR"))
        );
        when(assignmentService.getDoctorsLoad()).thenReturn(List.of());

        mockMvc.perform(get("/api/v1/head-doctor/doctors-load").with(authentication(auth)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isArray());
    }

    @Test
    @WithMockUser(username = HEAD_DOCTOR_ID, roles = "HEAD_DOCTOR")
    void headDoctorCanListCandidatesAndActiveAssignments() throws Exception {
        UUID patientUuid = UUID.fromString(PATIENT_ID);
        UUID doctorUuid = UUID.fromString(DOCTOR_ID);
        UUID intakeId = UUID.randomUUID();
        UUID assignmentId = UUID.randomUUID();

        when(assignmentService.getAssignmentCandidates()).thenReturn(List.of(
                new AssignmentCandidateResponse(
                        patientUuid, 1001L, "Nguyễn Văn A", intakeId, Instant.now(), doctorUuid, "BS. Trần B"
                )
        ));
        when(assignmentService.getActiveAssignments(null)).thenReturn(List.of(
                new ActiveAssignmentItemResponse(
                        assignmentId, patientUuid, 1001L, "Nguyễn Văn A",
                        doctorUuid, "BS. Trần B", AssignmentStatus.TRACKING, (short) 1, Instant.now()
                )
        ));

        mockMvc.perform(get("/api/v1/head-doctor/assignment-candidates"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].patientId").value(PATIENT_ID))
                .andExpect(jsonPath("$[0].fullName").value("Nguyễn Văn A"));

        mockMvc.perform(get("/api/v1/head-doctor/assignments"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].assignmentId").value(assignmentId.toString()))
                .andExpect(jsonPath("$[0].activeSlot").value(1));
    }
}
