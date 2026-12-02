package com.nhom12.nutrition.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doAnswer;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.cookie;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.Cookie;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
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
        "spring.jpa.hibernate.ddl-auto=validate",
        "app.cors.allowed-origins[0]=http://127.0.0.1:5174"
})
@ActiveProfiles("test")
@AutoConfigureMockMvc
@EnabledIfEnvironmentVariable(named = "AUTH_TEST_DATABASE_URL", matches = "jdbc:postgresql:.*")
class AuthIntegrationTest {

    private static final String COOKIE = "nutricare_refresh";
    private static final String DEMO_PASSWORD = "Demo@123456";
    private static final String PATIENT = "benhnhan1@nhom12.local";
    private static final String ADMIN = "admin@nhom12.local";
    private static final AtomicInteger NEXT_ORIGIN = new AtomicInteger();

    @Autowired
    private MockMvc mvc;

    @Autowired
    private ObjectMapper mapper;

    @Autowired
    private JdbcTemplate jdbc;

    @MockitoBean
    private AuthOtpDelivery delivery;

    private final String origin = "192.0.2." + NEXT_ORIGIN.incrementAndGet();
    private final Map<String, String> codes = new ConcurrentHashMap<>();

    @BeforeEach
    void captureOtp() {
        doAnswer(call -> {
            codes.put(call.getArgument(2) + ":" + call.getArgument(1), call.getArgument(3));
            return null;
        }).when(delivery).send(anyString(), anyString(), anyString(), anyString());
    }

    @ParameterizedTest
    @CsvSource({
            "admin@nhom12.local,ADMIN",
            "truongkhoa@nhom12.local,HEAD_DOCTOR",
            "bacsi1@nhom12.local,DOCTOR",
            "benhnhan1@nhom12.local,PATIENT"
    })
    void logsInWithEachSeedRole(String email, String role) throws Exception {
        var result = submit("login", Map.of("email", email, "password", DEMO_PASSWORD), null, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.role").value(role))
                .andExpect(jsonPath("$.user.userId").isNotEmpty())
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andExpect(cookie().httpOnly(COOKIE, true))
                .andExpect(cookie().secure(COOKIE, true))
                .andExpect(cookie().path(COOKIE, "/api/v1/auth"));
        JsonNode user = body(result).path("user");
        assertThat(user.path("patientId").isTextual()).isEqualTo(role.equals("PATIENT"));
        assertThat(user.path("clinicianId").isTextual()).isEqualTo(role.equals("DOCTOR") || role.equals("HEAD_DOCTOR"));
        if (role.equals("PATIENT")) {
            assertThat(user.path("portalAccess").asText()).isEqualTo("FULL");
        }
    }

    @Test
    void refreshRotatesHashAndLogoutRevokesAccessAndRefresh() throws Exception {
        var original = login(PATIENT, DEMO_PASSWORD);
        var rotated = submit("refresh", Map.of(), original.refresh(), null).andExpect(status().isOk());
        Cookie nextCookie = sessionCookie(rotated);
        String nextAccess = body(rotated).path("accessToken").asText();
        assertThat(nextCookie.getValue()).isNotEqualTo(original.refresh().getValue());
        assertThat(jdbc.queryForObject("""
                SELECT count(*) FROM nutrition.auth_session WHERE refresh_token_digest IN (?, ?)
                """, Integer.class, original.refresh().getValue(), nextCookie.getValue())).isZero();
        submit("refresh", Map.of(), original.refresh(), null).andExpect(status().isUnauthorized());
        submit("verify-phone", Map.of(), null, original.access()).andExpect(status().isUnauthorized());
        submit("verify-phone", Map.of(), null, nextAccess).andExpect(status().isNoContent());
        submit("logout", Map.of(), nextCookie, null).andExpect(status().isNoContent())
                .andExpect(cookie().maxAge(COOKIE, 0));
        submit("refresh", Map.of(), nextCookie, null).andExpect(status().isUnauthorized());
        submit("verify-phone", Map.of(), null, nextAccess).andExpect(status().isUnauthorized());
    }

    @Test
    void onlyOneConcurrentRefreshConsumesTheCookie() throws Exception {
        var original = login(PATIENT, DEMO_PASSWORD);
        var first = CompletableFuture.supplyAsync(() -> refreshStatus(original.refresh()));
        var second = CompletableFuture.supplyAsync(() -> refreshStatus(original.refresh()));
        assertThat(List.of(first.join(), second.join())).containsExactlyInAnyOrder(200, 401);
    }

    @Test
    void honorsConfiguredCorsOriginForCookieRequests() throws Exception {
        mvc.perform(post("/api/v1/auth/refresh").contentType(MediaType.APPLICATION_JSON).content("{}")
                .header("Origin", "http://127.0.0.1:5174"))
                .andExpect(status().isUnauthorized())
                .andExpect(header().string("Access-Control-Allow-Origin", "http://127.0.0.1:5174"))
                .andExpect(jsonPath("$.code").value("INVALID_SESSION"));
        mvc.perform(post("/api/v1/auth/refresh").contentType(MediaType.APPLICATION_JSON).content("{}")
                .header("Origin", "https://untrusted.example"))
                .andExpect(status().isForbidden());
    }

    @Test
    void protectedEndpointReturnsJson401And403() throws Exception {
        submit("verify-phone", Map.of(), null, null)
                .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("UNAUTHORIZED"));
        submit("verify-phone", Map.of(), null, login(ADMIN, DEMO_PASSWORD).access())
                .andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("FORBIDDEN"));
    }

    @Test
    void registersVerifiesEmailAndPhoneAndRevokesSessionsAfterChangingPassword() throws Exception {
        String email = uniqueEmail();
        String phone = "+84909123456";
        register(email, phone);
        submit("login", Map.of("email", email, "password", DEMO_PASSWORD), null, null)
                .andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("EMAIL_NOT_VERIFIED"));
        String verification = codes.get("verify-email:" + email);
        assertThat(verification).matches("[0-9]{6}");
        submit("resend-email-otp", Map.of("email", email), null, null).andExpect(status().isAccepted());
        assertThat(codes.get("verify-email:" + email)).isEqualTo(verification);
        String incorrectCode = verification.equals("000000") ? "000001" : "000000";
        submit("verify-email", Map.of("email", email, "code", incorrectCode), null, null)
                .andExpect(status().isBadRequest());
        assertThat(jdbc.queryForObject("""
                SELECT attempts FROM nutrition.contact_verification WHERE destination = ?
                """, Integer.class, email)).isEqualTo(1);
        verifyEmail(email);
        submit("verify-email", Map.of("email", email, "code", verification), null, null).andExpect(status().isBadRequest());
        var session = login(email, DEMO_PASSWORD);
        assertThat(session.user().path("portalAccess").asText()).isEqualTo("LIMITED");
        assertThat(session.user().path("phoneVerified").asBoolean()).isFalse();
        submit("verify-phone", Map.of(), null, session.access()).andExpect(status().isNoContent());
        submit("verify-phone", Map.of("code", codes.get("verify-phone:" + phone)), null, session.access())
                .andExpect(status().isNoContent());
        assertThat(login(email, DEMO_PASSWORD).user().path("phoneVerified").asBoolean()).isTrue();
        submit("change-password", Map.of("currentPassword", DEMO_PASSWORD, "newPassword", "Updated@12345"),
                null, session.access()).andExpect(status().isNoContent());
        submit("refresh", Map.of(), session.refresh(), null).andExpect(status().isUnauthorized());
        submit("verify-phone", Map.of(), null, session.access()).andExpect(status().isUnauthorized());
        login(email, "Updated@12345");
    }

    @Test
    void passwordResetUsesPurposeSpecificOtpAndRevokesAllSessions() throws Exception {
        String email = uniqueEmail();
        register(email, "+84909123455");
        verifyEmail(email);
        var session = login(email, DEMO_PASSWORD);
        submit("forgot-password", Map.of("email", email), null, null).andExpect(status().isAccepted());
        String code = codes.get("reset-password:" + email);
        assertThat(code).matches("[0-9]{6}");
        var reset = Map.of("email", email, "code", code, "newPassword", "Recovered@123");
        submit("forgot-password", reset, null, null).andExpect(status().isNoContent());
        submit("forgot-password", reset, null, null).andExpect(status().isBadRequest());
        submit("refresh", Map.of(), session.refresh(), null).andExpect(status().isUnauthorized());
        login(email, "Recovered@123");
    }

    @Test
    void repeatedWrongPasswordsPersistTemporaryLock() throws Exception {
        String email = uniqueEmail();
        register(email, "+84909123454");
        verifyEmail(email);
        var invalid = Map.of("email", email, "password", "wrong-password");
        for (int attempt = 1; attempt < 5; attempt++) {
            submit("login", invalid, null, null).andExpect(status().isUnauthorized());
        }
        submit("login", invalid, null, null).andExpect(status().isTooManyRequests());
        submit("login", Map.of("email", email, "password", DEMO_PASSWORD), null, null)
                .andExpect(status().isTooManyRequests()).andExpect(jsonPath("$.code").value("LOGIN_LOCKED"));
        assertThat(jdbc.queryForObject("""
                SELECT locked_until > now() FROM nutrition.app_user WHERE email = ?
                """, Boolean.class, email)).isTrue();
    }

    private ResultActions submit(String endpoint, Map<String, ?> body, Cookie refresh, String access) throws Exception {
        var request = post("/api/v1/auth/" + endpoint).contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(body))
                .with(http -> {
                    http.setRemoteAddr(origin);
                    return http;
                });
        if (refresh != null) {
            request.cookie(refresh);
        }
        if (access != null) {
            request.header("Authorization", "Bearer " + access);
        }
        return mvc.perform(request);
    }

    private int refreshStatus(Cookie refresh) {
        try {
            return submit("refresh", Map.of(), refresh, null).andReturn().getResponse().getStatus();
        } catch (Exception ex) {
            throw new IllegalStateException(ex);
        }
    }

    private void register(String email, String phone) throws Exception {
        submit("register", Map.of("fullName", "Bệnh nhân kiểm thử", "email", email, "phone", phone,
                "password", DEMO_PASSWORD), null, null).andExpect(status().isCreated());
    }

    private void verifyEmail(String email) throws Exception {
        submit("verify-email", Map.of("email", email, "code", codes.get("verify-email:" + email)), null, null)
                .andExpect(status().isNoContent());
    }

    private TestSession login(String email, String password) throws Exception {
        var result = submit("login", Map.of("email", email, "password", password), null, null)
                .andExpect(status().isOk());
        JsonNode value = body(result);
        return new TestSession(sessionCookie(result), value.path("accessToken").asText(), value.path("user"));
    }

    private Cookie sessionCookie(ResultActions result) {
        Cookie refresh = result.andReturn().getResponse().getCookie(COOKIE);
        assertThat(refresh).isNotNull();
        return refresh;
    }

    private JsonNode body(ResultActions result) throws Exception {
        return mapper.readTree(result.andReturn().getResponse().getContentAsByteArray());
    }

    private String uniqueEmail() {
        return UUID.randomUUID() + "@auth-test.example";
    }

    private record TestSession(Cookie refresh, String access, JsonNode user) {
    }
}
