package com.nhom12.nutrition.user;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doAnswer;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.nhom12.nutrition.auth.AuthOtpDelivery;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@SpringBootTest(properties = {
        "spring.datasource.url=${AUTH_TEST_DATABASE_URL}",
        "spring.datasource.username=${AUTH_TEST_DATABASE_USERNAME:nutrition_test}",
        "spring.datasource.password=${AUTH_TEST_DATABASE_PASSWORD:nutrition_local_test}",
        "spring.flyway.enabled=true",
        "spring.flyway.locations=classpath:db/migration,classpath:db/seed",
        "spring.jpa.hibernate.ddl-auto=validate"
})
@ActiveProfiles("test")
@AutoConfigureMockMvc
@EnabledIfEnvironmentVariable(named = "AUTH_TEST_DATABASE_URL", matches = "jdbc:postgresql:.*")
class AdminUserAndPortalE2eIntegrationTest {

    private static final String DEMO_PASSWORD = "Demo@123456";
    private static final String ADMIN_EMAIL = "admin@nhom12.local";
    private static final String HEAD_DOCTOR_EMAIL = "truongkhoa@nhom12.local";
    private static final UUID SEED_DOCTOR_2 = UUID.fromString("10000000-0000-4000-8000-000000000004");
    private static final AtomicInteger NEXT_ORIGIN = new AtomicInteger(100);

    @Autowired
    private MockMvc mvc;

    @Autowired
    private ObjectMapper mapper;

    @Autowired
    private JdbcTemplate jdbc;

    @MockitoBean
    private AuthOtpDelivery delivery;

    private final String origin = "198.51.100." + NEXT_ORIGIN.incrementAndGet();
    private final Map<String, String> otpCodes = new ConcurrentHashMap<>();

    @BeforeEach
    void captureOtp() {
        doAnswer(call -> {
            otpCodes.put(call.getArgument(2) + ":" + call.getArgument(1), call.getArgument(3));
            return null;
        }).when(delivery).send(anyString(), anyString(), anyString(), anyString());
    }

    @Test
    void adminCreatesStaffCascadesClinicianRoleLocksAndWritesAuditEvents() throws Exception {
        var adminSession = login(ADMIN_EMAIL, DEMO_PASSWORD);
        String staffEmail = "staff-" + UUID.randomUUID() + "@nhom12.local";

        // 1. Create DOCTOR staff -> app_user + clinician + audit_event
        var createResult = mvc.perform(post("/api/v1/admin/users")
                        .header("Authorization", "Bearer " + adminSession.accessToken())
                        .with(req -> {
                            req.setRemoteAddr(origin);
                            return req;
                        })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(Map.of(
                                "fullName", "BS. Kiểm Thử Tích Hợp",
                                "email", staffEmail,
                                "phone", "+84909887766",
                                "role", "DOCTOR",
                                "specialty", "Dinh dưỡng nội khoa",
                                "workContact", "028-3800-9999",
                                "reason", "Cấp tài khoản kiểm thử Phase C"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.user.role").value("DOCTOR"))
                .andExpect(jsonPath("$.user.clinician.specialty").value("Dinh dưỡng nội khoa"))
                .andExpect(jsonPath("$.temporaryPassword").isNotEmpty());

        JsonNode created = body(createResult);
        UUID staffId = UUID.fromString(created.path("user").path("id").asText());
        String tempPassword = created.path("temporaryPassword").asText();

        assertThat(jdbc.queryForObject(
                "SELECT role FROM nutrition.clinician WHERE id = ?", String.class, staffId
        )).isEqualTo("DOCTOR");

        // Staff logs in using temporary password
        var staffSession = login(staffEmail, tempPassword);
        assertThat(staffSession.user().path("role").asText()).isEqualTo("DOCTOR");
        assertThat(staffSession.user().path("clinicianId").asText()).isEqualTo(staffId.toString());

        // Non-admin cannot access /api/v1/admin/users (IDOR/RBAC check)
        mvc.perform(get("/api/v1/admin/users")
                        .header("Authorization", "Bearer " + staffSession.accessToken()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));

        // 2. Role change DOCTOR -> HEAD_DOCTOR cascades to nutrition.clinician and revokes active session
        mvc.perform(patch("/api/v1/admin/users/{id}/role", staffId)
                        .header("Authorization", "Bearer " + adminSession.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(Map.of(
                                "role", "HEAD_DOCTOR",
                                "reason", "Bổ nhiệm Trưởng khoa kiểm thử"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("HEAD_DOCTOR"));

        assertThat(jdbc.queryForObject(
                "SELECT role FROM nutrition.clinician WHERE id = ?", String.class, staffId
        )).isEqualTo("HEAD_DOCTOR");

        // Old doctor access token was revoked on role change
        mvc.perform(get("/api/v1/doctors/me/dashboard")
                        .header("Authorization", "Bearer " + staffSession.accessToken()))
                .andExpect(status().isUnauthorized());

        // 3. Admin cannot self-lock or lock last active admin
        UUID adminId = UUID.fromString(adminSession.user().path("userId").asText());
        mvc.perform(patch("/api/v1/admin/users/{id}/status", adminId)
                        .header("Authorization", "Bearer " + adminSession.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(Map.of(
                                "status", "LOCKED",
                                "reason", "Thử tự khóa"
                        ))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("SELF_ACTION_FORBIDDEN"));

        // 4. Lock staff account -> login blocked & audit events recorded
        mvc.perform(patch("/api/v1/admin/users/{id}/status", staffId)
                        .header("Authorization", "Bearer " + adminSession.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(Map.of(
                                "status", "LOCKED",
                                "reason", "Tạm khóa sau khi kiểm thử"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("LOCKED"));

        submitAuth("login", Map.of("email", staffEmail, "password", tempPassword), null)
                .andExpect(status().isTooManyRequests());

        Integer auditCount = jdbc.queryForObject("""
                SELECT count(*) FROM nutrition.audit_event
                WHERE object_type = 'app_user' AND object_id = ?
                  AND action IN ('ADMIN_USER_CREATED', 'ADMIN_USER_ROLE_CHANGED', 'ADMIN_USER_STATUS_CHANGED')
                """, Integer.class, staffId);
        assertThat(auditCount).isEqualTo(3);
    }

    @Test
    void e2e1OnboardingLimitedPortalToFullPortalAndIdorGuards() throws Exception {
        String patientEmail = "e2e1-" + UUID.randomUUID() + "@nhom12.local";
        String patientPhone = "+8490" + String.format("%07d", Math.abs(UUID.randomUUID().hashCode()) % 10_000_000);

        // 1. Register PATIENT -> blocked before email verification
        submitAuth("register", Map.of(
                "fullName", "Bệnh Nhân E2E-1",
                "email", patientEmail,
                "phone", patientPhone,
                "password", DEMO_PASSWORD
        ), null).andExpect(status().isCreated());

        submitAuth("login", Map.of("email", patientEmail, "password", DEMO_PASSWORD), null)
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("EMAIL_NOT_VERIFIED"));

        // Unauthenticated cannot access onboarding
        mvc.perform(get("/api/v1/patients/me/onboarding"))
                .andExpect(status().isUnauthorized());

        // 2. Verify email OTP -> login into LIMITED portal
        String emailOtp = otpCodes.get("verify-email:" + patientEmail);
        submitAuth("verify-email", Map.of("email", patientEmail, "code", emailOtp), null)
                .andExpect(status().isNoContent());

        var patientSession = login(patientEmail, DEMO_PASSWORD);
        UUID patientId = UUID.fromString(patientSession.user().path("patientId").asText());
        assertThat(patientSession.user().path("portalAccess").asText()).isEqualTo("LIMITED");
        assertThat(patientSession.user().path("phoneVerified").asBoolean()).isFalse();

        // 3. Complete Onboarding BMI (170cm / 70kg -> 24.22) with "Chưa rõ"
        mvc.perform(put("/api/v1/patients/me/onboarding")
                        .header("Authorization", "Bearer " + patientSession.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(Map.of(
                                "draft", false,
                                "dateOfBirth", "1995-06-15",
                                "sex", "MALE",
                                "address", "Quận 1, TP.HCM",
                                "baselineHeightCm", 170,
                                "baselineWeightKg", 70,
                                "activityLevel", "MODERATE",
                                "goals", "Duy trì cân nặng hợp lý",
                                "conditionsUnknown", true,
                                "allergiesUnknown", true
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.onboardingCompleted").value(true))
                .andExpect(jsonPath("$.profile.baselineBmi").value(24.22));

        // 4. Verify phone OTP -> submit intake request (SUBMITTED)
        submitAuth("verify-phone", Map.of(), patientSession.accessToken())
                .andExpect(status().isNoContent());
        String phoneOtp = otpCodes.get("verify-phone:" + patientPhone);
        submitAuth("verify-phone", Map.of("code", phoneOtp), patientSession.accessToken())
                .andExpect(status().isNoContent());

        var intakeResult = mvc.perform(post("/api/v1/intake-requests")
                        .header("Authorization", "Bearer " + patientSession.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(Map.of(
                                "previouslyExaminedHere", false,
                                "declarationNotes", "Hồ sơ tiếp nhận E2E-1",
                                "submitNow", true
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("SUBMITTED"));
        UUID intakeId = UUID.fromString(body(intakeResult).path("id").asText());

        // 5. Anti-IDOR checks: patient cannot call head-doctor review or admin endpoints
        mvc.perform(post("/api/v1/head-doctor/intakes/{id}/review", intakeId)
                        .header("Authorization", "Bearer " + patientSession.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(Map.of("decision", "VERIFIED"))))
                .andExpect(status().isForbidden());

        var adminSession = login(ADMIN_EMAIL, DEMO_PASSWORD);
        mvc.perform(get("/api/v1/patients/me")
                        .header("Authorization", "Bearer " + adminSession.accessToken()))
                .andExpect(status().isForbidden());

        // 6. HEAD_DOCTOR verifies intake and assigns DOCTOR (TRACKING) -> Patient portal unlocks FULL
        var headDoctorSession = login(HEAD_DOCTOR_EMAIL, DEMO_PASSWORD);
        mvc.perform(post("/api/v1/head-doctor/intakes/{id}/review", intakeId)
                        .header("Authorization", "Bearer " + headDoctorSession.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(Map.of(
                                "decision", "VERIFIED",
                                "response", "Hồ sơ hợp lệ cho E2E-1"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("VERIFIED"));

        mvc.perform(post("/api/v1/head-doctor/assignments")
                        .header("Authorization", "Bearer " + headDoctorSession.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(Map.of(
                                "patientId", patientId.toString(),
                                "doctorId", SEED_DOCTOR_2.toString(),
                                "reason", "Phân công theo dõi E2E-1"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("TRACKING"));

        var unlockedSession = login(patientEmail, DEMO_PASSWORD);
        assertThat(unlockedSession.user().path("portalAccess").asText()).isEqualTo("FULL");
        assertThat(unlockedSession.user().path("phoneVerified").asBoolean()).isTrue();
    }

    private ResultActions submitAuth(String endpoint, Map<String, ?> payload, String accessToken) throws Exception {
        var request = post("/api/v1/auth/" + endpoint)
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(payload))
                .with(http -> {
                    http.setRemoteAddr(origin);
                    return http;
                });
        if (accessToken != null) {
            request.header("Authorization", "Bearer " + accessToken);
        }
        return mvc.perform(request);
    }

    private TestSession login(String email, String password) throws Exception {
        var result = submitAuth("login", Map.of("email", email, "password", password), null)
                .andExpect(status().isOk());
        JsonNode json = body(result);
        return new TestSession(json.path("accessToken").asText(), json.path("user"));
    }

    private JsonNode body(ResultActions result) throws Exception {
        return mapper.readTree(result.andReturn().getResponse().getContentAsByteArray());
    }

    private record TestSession(String accessToken, JsonNode user) {
    }
}
