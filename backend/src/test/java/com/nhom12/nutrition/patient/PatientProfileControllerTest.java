package com.nhom12.nutrition.patient;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.nhom12.nutrition.auth.AuthStore;
import com.nhom12.nutrition.auth.AuthTokens;
import com.nhom12.nutrition.auth.CurrentUser;
import com.nhom12.nutrition.auth.Role;
import com.nhom12.nutrition.shared.config.SecurityConfig;
import com.nhom12.nutrition.shared.error.GlobalExceptionHandler;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(controllers = PatientProfileController.class)
@Import({GlobalExceptionHandler.class, SecurityConfig.class})
@ActiveProfiles("test")
class PatientProfileControllerTest {

    private static final UUID PATIENT_ID = UUID.fromString("10000000-0000-4000-8000-000000000005");
    private static final UUID DOCTOR_ID = UUID.fromString("10000000-0000-4000-8000-000000000003");

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private AuthStore authStore;

    @MockitoBean
    private AuthTokens authTokens;

    @MockitoBean
    private PatientProfileService service;

    @Test
    void unauthenticatedRequestsReturn401() throws Exception {
        mockMvc.perform(get("/api/v1/patients/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHORIZED"));

        mockMvc.perform(get("/api/v1/patients/me/onboarding"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHORIZED"));
    }

    @Test
    void nonPatientRoleReturns403() throws Exception {
        var doctorAuth = authFor(new CurrentUser(DOCTOR_ID, Role.DOCTOR, null, DOCTOR_ID));

        mockMvc.perform(get("/api/v1/patients/me").with(authentication(doctorAuth)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));

        mockMvc.perform(get("/api/v1/patients/me/onboarding").with(authentication(doctorAuth)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
    }

    @Test
    void patientGetsOwnProfileWithBmiAndCode() throws Exception {
        var patientAuth = authFor(new CurrentUser(PATIENT_ID, Role.PATIENT, PATIENT_ID, null));
        when(service.getMyProfile(PATIENT_ID)).thenReturn(sampleProfile());

        mockMvc.perform(get("/api/v1/patients/me").with(authentication(patientAuth)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.formattedPatientCode").value("BN-000001"))
                .andExpect(jsonPath("$.baselineBmi").value(25.78))
                .andExpect(jsonPath("$.phoneVerified").value(false));
    }

    @Test
    void invalidHeightOnOnboardingReturns400ValidationError() throws Exception {
        var patientAuth = authFor(new CurrentUser(PATIENT_ID, Role.PATIENT, PATIENT_ID, null));

        mockMvc.perform(put("/api/v1/patients/me/onboarding")
                        .with(authentication(patientAuth))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "draft": true,
                                  "baselineHeightCm": 0,
                                  "baselineWeightKg": 74.5,
                                  "conditionsUnknown": true,
                                  "allergiesUnknown": true
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.fieldErrors.baselineHeightCm").isNotEmpty());
    }

    @Test
    void patientUpdatesProfileSuccessfully() throws Exception {
        var patientAuth = authFor(new CurrentUser(PATIENT_ID, Role.PATIENT, PATIENT_ID, null));
        when(service.updateMyProfile(eq(PATIENT_ID), any())).thenReturn(sampleProfile());

        mockMvc.perform(put("/api/v1/patients/me")
                        .with(authentication(patientAuth))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fullName": "Lê Văn An",
                                  "dateOfBirth": "1988-05-14",
                                  "sex": "MALE",
                                  "address": "Quận 3, TP.HCM",
                                  "baselineHeightCm": 170,
                                  "baselineWeightKg": 74.5,
                                  "activityLevel": "MODERATE",
                                  "goals": "Kiểm soát đường huyết"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.baselineBmi").value(25.78));
    }

    private static UsernamePasswordAuthenticationToken authFor(CurrentUser user) {
        return new UsernamePasswordAuthenticationToken(
                user,
                null,
                List.of(new SimpleGrantedAuthority("ROLE_" + user.role().name()))
        );
    }

    private static PatientProfileDtos.ProfileResponse sampleProfile() {
        return new PatientProfileDtos.ProfileResponse(
                PATIENT_ID,
                PATIENT_ID,
                1L,
                "BN-000001",
                LocalDate.of(2026, 11, 25),
                "Lê Văn An",
                "benhnhan1@nhom12.local",
                "+84901000005",
                true,
                Instant.now(),
                false,
                null,
                "LIMITED",
                LocalDate.of(1988, 5, 14),
                "MALE",
                "Quận 3, TP.HCM",
                new BigDecimal("170.00"),
                new BigDecimal("74.50"),
                new BigDecimal("25.78"),
                "MODERATE",
                "Kiểm soát đường huyết",
                "Tiền đái tháo đường"
        );
    }
}
