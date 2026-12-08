package com.nhom12.nutrition.user;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.nhom12.nutrition.auth.AuthStore;
import com.nhom12.nutrition.auth.AuthTokens;
import com.nhom12.nutrition.auth.CurrentUser;
import com.nhom12.nutrition.auth.Role;
import com.nhom12.nutrition.auth.UserStatus;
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
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(controllers = AdminUserController.class)
@Import({GlobalExceptionHandler.class, SecurityConfig.class})
@ActiveProfiles("test")
class AdminUserControllerTest {

    private static final UUID ADMIN_ID = UUID.fromString("10000000-0000-4000-8000-000000000001");
    private static final UUID HEAD_DOCTOR_ID = UUID.fromString("10000000-0000-4000-8000-000000000002");
    private static final UUID DOCTOR_ID = UUID.fromString("10000000-0000-4000-8000-000000000003");
    private static final UUID PATIENT_ID = UUID.fromString("10000000-0000-4000-8000-000000000005");

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private AuthStore authStore;

    @MockitoBean
    private AuthTokens authTokens;

    @MockitoBean
    private AdminUserService service;

    @Test
    void unauthenticatedRequestsReturn401() throws Exception {
        mockMvc.perform(get("/api/v1/admin/users"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHORIZED"));

        mockMvc.perform(get("/api/v1/admin/users/summary"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHORIZED"));
    }

    @Test
    void nonAdminRolesAreBlockedWith403() throws Exception {
        var patientAuth = authFor(new CurrentUser(PATIENT_ID, Role.PATIENT, PATIENT_ID, null));
        var doctorAuth = authFor(new CurrentUser(DOCTOR_ID, Role.DOCTOR, null, DOCTOR_ID));
        var headDoctorAuth = authFor(new CurrentUser(HEAD_DOCTOR_ID, Role.HEAD_DOCTOR, null, HEAD_DOCTOR_ID));

        mockMvc.perform(get("/api/v1/admin/users").with(authentication(patientAuth)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));

        mockMvc.perform(get("/api/v1/admin/users/summary").with(authentication(doctorAuth)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));

        mockMvc.perform(patch("/api/v1/admin/users/{id}/role", DOCTOR_ID)
                        .with(authentication(headDoctorAuth))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "role": "HEAD_DOCTOR", "reason": "Không đủ quyền" }
                                """))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
    }

    @Test
    void adminListsUsersAndSummarySuccessfully() throws Exception {
        var adminAuth = authFor(new CurrentUser(ADMIN_ID, Role.ADMIN, null, null));
        when(service.listUsers(null, null, null, 0, 20)).thenReturn(
                new AdminUserDtos.UserPageResponse(List.of(sampleDoctor()), 0, 20, 1, 1)
        );
        when(service.summary()).thenReturn(
                new AdminUserDtos.AdminUserSummaryResponse(7, 7, 0, 0, 0, 1, 1, 1, 2, 3, 2)
        );

        mockMvc.perform(get("/api/v1/admin/users").with(authentication(adminAuth)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].email").value("bacsi1@nhom12.local"))
                .andExpect(jsonPath("$.items[0].passwordHash").doesNotExist())
                .andExpect(jsonPath("$.totalItems").value(1));

        mockMvc.perform(get("/api/v1/admin/users/summary").with(authentication(adminAuth)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalUsers").value(7))
                .andExpect(jsonPath("$.activeAdminCount").value(1));
    }

    @Test
    void validationRejectsMissingReasonAndInvalidPhone() throws Exception {
        var adminAuth = authFor(new CurrentUser(ADMIN_ID, Role.ADMIN, null, null));

        mockMvc.perform(patch("/api/v1/admin/users/{id}/status", DOCTOR_ID)
                        .with(authentication(adminAuth))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "status": "LOCKED", "reason": "" }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.fieldErrors.reason").isNotEmpty());

        mockMvc.perform(patch("/api/v1/admin/users/{id}/role", DOCTOR_ID)
                        .with(authentication(adminAuth))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "role": "HEAD_DOCTOR", "reason": "ok" }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.fieldErrors.reason").isNotEmpty());

        mockMvc.perform(post("/api/v1/admin/users")
                        .with(authentication(adminAuth))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fullName": "BS Test",
                                  "email": "test.bs@nhom12.local",
                                  "phone": "0901234567",
                                  "role": "DOCTOR"
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.fieldErrors.phone").isNotEmpty());
    }

    @Test
    void adminCreatesStaffAndChangesRoleSuccessfully() throws Exception {
        var adminAuth = authFor(new CurrentUser(ADMIN_ID, Role.ADMIN, null, null));
        when(service.createStaff(any(), any(), any())).thenReturn(
                new AdminUserDtos.CreateStaffResponse(sampleDoctor(), "Ab3@Xy9#Kp2m")
        );
        when(service.updateRole(any(), eq(DOCTOR_ID), any(), any())).thenReturn(sampleHeadDoctor());

        mockMvc.perform(post("/api/v1/admin/users")
                        .with(authentication(adminAuth))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fullName": "BS. Nguyễn Lan Anh",
                                  "email": "bacsi1@nhom12.local",
                                  "phone": "+84901000003",
                                  "role": "DOCTOR",
                                  "specialty": "Nội tiết"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.user.role").value("DOCTOR"))
                .andExpect(jsonPath("$.temporaryPassword").value("Ab3@Xy9#Kp2m"));

        mockMvc.perform(patch("/api/v1/admin/users/{id}/role", DOCTOR_ID)
                        .with(authentication(adminAuth))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "role": "HEAD_DOCTOR",
                                  "reason": "Bổ nhiệm Trưởng khoa dinh dưỡng"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("HEAD_DOCTOR"));
    }

    private static UsernamePasswordAuthenticationToken authFor(CurrentUser user) {
        return new UsernamePasswordAuthenticationToken(
                user,
                null,
                List.of(new SimpleGrantedAuthority("ROLE_" + user.role().name()))
        );
    }

    private static AdminUserDtos.UserSummary sampleDoctor() {
        return new AdminUserDtos.UserSummary(
                DOCTOR_ID,
                Role.DOCTOR,
                "BS. Nguyễn Lan Anh",
                "bacsi1@nhom12.local",
                "+84901000003",
                UserStatus.ACTIVE,
                true,
                true,
                0,
                null,
                Instant.now(),
                Instant.now(),
                null,
                null,
                new AdminUserDtos.ClinicianInfo("Nội tiết", "Thạc sĩ", "8 năm", "Bác sĩ điều trị", "028-3800-1002", 2)
        );
    }

    private static AdminUserDtos.UserSummary sampleHeadDoctor() {
        return new AdminUserDtos.UserSummary(
                DOCTOR_ID,
                Role.HEAD_DOCTOR,
                "BS. Nguyễn Lan Anh",
                "bacsi1@nhom12.local",
                "+84901000003",
                UserStatus.ACTIVE,
                true,
                true,
                0,
                null,
                Instant.now(),
                Instant.now(),
                null,
                null,
                new AdminUserDtos.ClinicianInfo("Nội tiết", "Thạc sĩ", "8 năm", "Trưởng khoa", "028-3800-1002", 2)
        );
    }
}
