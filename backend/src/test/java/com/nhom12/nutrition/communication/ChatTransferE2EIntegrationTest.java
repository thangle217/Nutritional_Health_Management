package com.nhom12.nutrition.communication;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.nhom12.nutrition.communication.NotificationOutboxService.Channel;
import com.nhom12.nutrition.communication.NotificationOutboxService.Source;
import java.nio.file.Path;
import java.sql.Date;
import java.time.LocalDate;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@SpringBootTest(properties = {
        "spring.datasource.url=${AUTH_TEST_DATABASE_URL}",
        "spring.datasource.username=${AUTH_TEST_DATABASE_USERNAME:nutrition_test}",
        "spring.datasource.password=${AUTH_TEST_DATABASE_PASSWORD:nutrition_local_test}",
        "spring.flyway.enabled=true", "spring.flyway.locations=classpath:db/migration,classpath:db/seed",
        "spring.jpa.hibernate.ddl-auto=validate"
})
@AutoConfigureMockMvc
@ActiveProfiles("test")
@EnabledIfEnvironmentVariable(named = "AUTH_TEST_DATABASE_URL", matches = "jdbc:postgresql:.*")
class ChatTransferE2EIntegrationTest {
    private static final UUID HEAD = UUID.fromString("10000000-0000-4000-8000-000000000002");
    private static final UUID FIRST = UUID.fromString("10000000-0000-4000-8000-000000000003");
    private static final UUID SECOND = UUID.fromString("10000000-0000-4000-8000-000000000004");
    private static final String CONVERSATIONS = "/api/v1/conversations";
    @TempDir static Path uploads;
    @DynamicPropertySource
    static void storage(DynamicPropertyRegistry properties) {
        properties.add("app.storage.root", () -> uploads.toString());
    }

    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired ObjectMapper mapper;
    @Autowired ChatEventCardService cards;
    @Autowired NotificationOutboxService outbox;

    @Test
    void transferPreservesHistoryAndHandsOverOnlyUnresolvedAlerts() throws Exception {
        UUID patient = UUID.randomUUID();
        String email = patient + "@test.local";
        jdbc.update("""
                INSERT INTO nutrition.app_user (id, role, full_name, email, phone, email_verified_at, password_hash, status)
                SELECT ?, 'PATIENT', 'Kiểm thử hội thoại', ?, '+84987654400', now(), password_hash, 'ACTIVE'
                FROM nutrition.app_user WHERE id = ?
                """, patient, email, FIRST);
        jdbc.update("INSERT INTO nutrition.patient (id) VALUES (?)", patient);
        jdbc.update("""
                INSERT INTO nutrition.patient_intake (patient_id, previously_examined_here, status, reviewed_by, reviewed_at)
                VALUES (?, false, 'VERIFIED', ?, now())
                """, patient, HEAD);
        String patientToken = login(email);
        String head = login("truongkhoa@nhom12.local");
        String first = login("bacsi1@nhom12.local");
        String second = login("bacsi2@nhom12.local");
        String other = login("benhnhan2@nhom12.local");
        JsonNode original = assign(head, patient, FIRST);
        UUID assignment = UUID.fromString(original.get("id").asText());
        String messages = CONVERSATIONS + "/" + original.get("conversationId").asText() + "/messages";
        String filtered = CONVERSATIONS + "?patientId=" + patient;

        mvc.perform(get(filtered).header("Authorization", first)).andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].callPhone").doesNotExist());
        jdbc.update("UPDATE nutrition.app_user SET phone_verified_at = now() WHERE id = ?", patient);
        mvc.perform(get(filtered).header("Authorization", first)).andExpect(jsonPath("$.content[0].callPhone").value("+84987654400"));
        mvc.perform(get(filtered).header("Authorization", patientToken)).andExpect(jsonPath("$.content[0].callPhone").value("028-3800-1002"));

        MockMultipartFile file = new MockMultipartFile("file", "nhat-ky.pdf", "application/pdf", "%PDF-test".getBytes());
        UUID request = UUID.randomUUID();
        mvc.perform(multipart(messages).file(file).header("Authorization", other)).andExpect(status().isForbidden());
        for (int attempt = 0; attempt < 2; attempt++) {
            mvc.perform(multipart(messages).file(file).param("requestId", request.toString()).header("Authorization", patientToken))
                    .andExpect(status().isCreated()).andExpect(jsonPath("$.id").value(request.toString()));
        }
        JsonNode media = body(mvc.perform(get(messages).header("Authorization", first)).andExpect(status().isOk()))
                .at("/content/0/attachments/0");
        String download = media.get("downloadUrl").asText();
        mvc.perform(get(download).header("Authorization", first)).andExpect(status().isOk()).andExpect(content().bytes(file.getBytes()));
        mvc.perform(get(download).header("Authorization", other)).andExpect(status().isForbidden());
        mvc.perform(get(download).header("Authorization", head)).andExpect(status().isForbidden());
        postJson(messages, patientToken, Map.of("followUp", true)).andExpect(status().isForbidden());
        postJson(messages, first, Map.of("followUp", true)).andExpect(status().isCreated());
        assertThat(count("SELECT count(*) FROM nutrition.appointment WHERE assignment_id = ? AND request_type = 'FOLLOW_UP'", assignment)).isOne();
        assertThat(count("SELECT count(*) FROM nutrition.patient_interaction WHERE patient_id = ? AND kind = 'CHAT_MESSAGE'", patient)).isOne();
        assertThat(count("SELECT count(*) FROM nutrition.notification WHERE event_key = ?", "CHAT:" + request)).isOne();

        UUID event = jdbc.queryForObject("""
                INSERT INTO nutrition.follow_up_event (patient_id, assignment_id, event_date, event_type, dedupe_key)
                VALUES (?, ?, current_date, 'JOURNAL_SUBMITTED', ?) RETURNING id
                """, UUID.class, patient, assignment, "JOURNAL_SUBMITTED:" + patient);
        assertThat(cards.addFollowUp(event, "Nhật ký ngày")).isTrue();
        assertThat(cards.addFollowUp(event, "Nhật ký ngày")).isFalse();
        UUID open = yellow(patient, assignment, "OPEN", 0);
        UUID acknowledged = yellow(patient, assignment, "ACKNOWLEDGED", 1);
        UUID resolved = yellow(patient, assignment, "RESOLVED", 2);

        JsonNode next = assign(head, patient, SECOND);
        String current = CONVERSATIONS + "/" + next.get("conversationId").asText() + "/messages";
        for (String token : new String[]{first, second, other}) {
            mvc.perform(get(messages).header("Authorization", token)).andExpect(status().isForbidden());
            mvc.perform(get(download).header("Authorization", token)).andExpect(status().isForbidden());
        }
        mvc.perform(get(current).header("Authorization", first)).andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/health-metrics?patientId=" + patient).header("Authorization", first)).andExpect(status().isForbidden());
        mvc.perform(multipart(messages).file(file).header("Authorization", first)).andExpect(status().isForbidden());
        postJson(messages, patientToken, Map.of("body", "Lịch sử")).andExpect(status().isForbidden());
        mvc.perform(get(download).header("Authorization", patientToken)).andExpect(status().isOk());
        mvc.perform(get(messages).header("Authorization", patientToken)).andExpect(status().isOk())
                .andExpect(jsonPath("$.content[?(@.kind == 'JOURNAL_SUBMITTED')]").isNotEmpty())
                .andExpect(jsonPath("$.content[?(@.kind == 'YELLOW_CALORIE')]").isNotEmpty());
        mvc.perform(get(filtered).header("Authorization", patientToken)).andExpect(jsonPath("$.content[1].active").value(false));
        postJson(current, patientToken, Map.of("body", "Chào bác sĩ mới")).andExpect(status().isCreated());
        mvc.perform(get(current).header("Authorization", second)).andExpect(jsonPath("$.content[0].body").value("Chào bác sĩ mới"));
        for (UUID alert : new UUID[]{open, acknowledged}) {
            assertThat(count("SELECT count(*) FROM nutrition.alert_event WHERE alert_id = ? AND kind = 'TRANSFERRED'", alert)).isOne();
            assertThat(jdbc.queryForObject("SELECT assignment_id FROM nutrition.alert WHERE id = ?", UUID.class, alert)).isEqualTo(assignment);
        }
        assertThat(count("SELECT count(*) FROM nutrition.alert_event WHERE alert_id = ? AND kind = 'TRANSFERRED'", resolved)).isZero();
        String notice = jdbc.queryForObject("SELECT id FROM nutrition.notification WHERE alert_id = ? AND recipient_id = ?",
                UUID.class, open, SECOND).toString();
        String read = "/api/v1/notifications/" + notice + "/read";
        mvc.perform(get("/api/v1/alerts?status=OPEN").header("Authorization", second)).andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id", org.hamcrest.Matchers.hasItem(open.toString())));
        mvc.perform(get("/api/v1/notifications?size=100").header("Authorization", second)).andExpect(status().isOk())
                .andExpect(jsonPath("$.content[?(@.kind == 'TRANSFER')].id", org.hamcrest.Matchers.hasItem(notice)));
        mvc.perform(patch(read).header("Authorization", first)).andExpect(status().isForbidden());
        mvc.perform(patch(read).header("Authorization", second)).andExpect(status().isNoContent());
        mvc.perform(patch(read).header("Authorization", second)).andExpect(status().isNoContent());
        assertThat(jdbc.queryForObject("SELECT status FROM nutrition.alert WHERE id = ?", String.class, open)).isEqualTo("OPEN");
        postJson("/api/v1/alerts/" + open + "/acknowledge", first, Map.of()).andExpect(status().isForbidden());
        postJson("/api/v1/alerts/" + open + "/acknowledge", second, Map.of()).andExpect(status().isOk());
    }

    @Test
    void inboxScopesDedupeAndReadByRecipientAndChannel() throws Exception {
        String key = "NOTICE:" + UUID.randomUUID();
        UUID message = UUID.randomUUID();
        for (Channel channel : Channel.values()) {
            assertThat(outbox.enqueue(FIRST, channel, key, Source.MESSAGE, message)).isTrue();
            assertThat(outbox.enqueue(FIRST, channel, key, Source.MESSAGE, message)).isFalse();
        }
        assertThat(outbox.enqueue(SECOND, Channel.IN_APP, key, Source.MESSAGE, message)).isTrue();
        UUID email = jdbc.queryForObject("SELECT id FROM nutrition.notification WHERE event_key = ? AND channel = 'EMAIL'",
                UUID.class, key);
        String first = login("bacsi1@nhom12.local");
        mvc.perform(patch("/api/v1/notifications/" + email + "/read").header("Authorization", first)).andExpect(status().isForbidden());
        UUID own = noticeId(key, FIRST);
        UUID other = noticeId(key, SECOND);
        mvc.perform(get("/api/v1/notifications?size=100").header("Authorization", first)).andExpect(status().isOk())
                .andExpect(jsonPath("$.content[*].id", org.hamcrest.Matchers.hasItem(own.toString())))
                .andExpect(jsonPath("$.content[*].id", org.hamcrest.Matchers.not(org.hamcrest.Matchers.hasItem(other.toString()))))
                .andExpect(jsonPath("$.content[*].id", org.hamcrest.Matchers.not(org.hamcrest.Matchers.hasItem(email.toString()))));
    }

    private UUID noticeId(String key, UUID recipient) {
        return jdbc.queryForObject("SELECT id FROM nutrition.notification WHERE event_key = ? AND channel = 'IN_APP' AND recipient_id = ?",
                UUID.class, key, recipient);
    }

    private UUID yellow(UUID patient, UUID assignment, String state, int daysAgo) {
        Date date = Date.valueOf(LocalDate.of(2026, 1, 10).minusDays(daysAgo));
        jdbc.update("INSERT INTO nutrition.daily_journal (patient_id, journal_date) VALUES (?, ?)", patient, date);
        UUID assessment = jdbc.queryForObject("""
                INSERT INTO nutrition.calorie_assessment (patient_id, journal_date, state, actual_kcal, target_kcal)
                VALUES (?, ?, 'YELLOW', 1500, 2000) RETURNING id
                """, UUID.class, patient, date);
        UUID id = jdbc.queryForObject("""
                INSERT INTO nutrition.alert (patient_id, assignment_id, type, calorie_assessment_id, journal_date, occurred_at)
                VALUES (?, ?, 'YELLOW_CALORIE', ?, ?, now()) RETURNING id
                """, UUID.class, patient, assignment, assessment, date);
        if (!state.equals("OPEN")) {
            jdbc.update("UPDATE nutrition.alert SET acknowledged_at = now(), acknowledged_by = ?, status = 'ACKNOWLEDGED' WHERE id = ?", FIRST, id);
        }
        if (state.equals("RESOLVED")) {
            jdbc.update("UPDATE nutrition.alert SET resolved_at = now(), resolved_by = ?, resolution = 'Xong', status = 'RESOLVED' WHERE id = ?", FIRST, id);
        }
        return id;
    }

    private JsonNode assign(String head, UUID patient, UUID doctor) throws Exception {
        return body(postJson("/api/v1/head-doctor/assignments", head, Map.of("patientId", patient, "doctorId", doctor))
                .andExpect(status().isCreated()));
    }

    private ResultActions postJson(String path, String token, Object data) throws Exception {
        return mvc.perform(post(path).header("Authorization", token).contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsBytes(data)));
    }

    private int count(String sql, Object parameter) {
        return jdbc.queryForObject(sql, Integer.class, parameter);
    }

    private String login(String email) throws Exception {
        var result = mvc.perform(post("/api/v1/auth/login").with(r -> { r.setRemoteAddr("192.0.2.44"); return r; })
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsBytes(Map.of("email", email, "password", "Demo@123456")))).andExpect(status().isOk());
        return "Bearer " + body(result).get("accessToken").asText();
    }

    private JsonNode body(ResultActions actions) throws Exception {
        return mapper.readTree(actions.andReturn().getResponse().getContentAsByteArray());
    }
}
