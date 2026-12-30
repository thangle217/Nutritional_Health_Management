package com.nhom12.nutrition.mealplan;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.sql.Date;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataAccessException;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/**
 * E2E-3 against a real PostgreSQL database: publication, early stop and
 * FoodSafetyReview generation for an allergy that matches an applied meal.
 *
 * The test is intentionally gated because the normal unit-test profile does
 * not provide PostgreSQL. CI enables it with AUTH_TEST_DATABASE_URL.
 */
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
class PrescriptionFoodSafetyE2EIntegrationTest {

    private static final String DEMO_PASSWORD = "Demo@123456";
    private static final UUID HEAD_DOCTOR_ID = UUID.fromString("10000000-0000-4000-8000-000000000002");
    private static final UUID DOCTOR_ID = UUID.fromString("10000000-0000-4000-8000-000000000003");
    private static final String BCRYPT_HASH = "$2a$10$A9gvPpq2npaG7x7tko835e0gNL1qx7I4Yi//NvXfW6sMf2KSFrKLK";
    private static final ZoneId VIETNAM_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    @Autowired
    private MockMvc mvc;

    @Autowired
    private ObjectMapper mapper;

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private PrescriptionProcedureService procedures;

    @Test
    void e2e3_publishesStopsEarlyAndCreatesFoodSafetyReview() throws Exception {
        UUID patientId = UUID.randomUUID();
        UUID assignmentId = seedPatientAndAssignment(patientId);
        UUID allergenId = UUID.randomUUID();
        UUID foodVersionId = seedPublishedFood(allergenId);
        LocalDate start = LocalDate.now(VIETNAM_ZONE).plusDays(1);
        UUID prescriptionId = seedDraftPrescription(patientId, assignmentId, foodVersionId, start);
        UUID versionId = jdbc.queryForObject(
                "SELECT id FROM nutrition.prescription_version WHERE prescription_id = ?",
                UUID.class, prescriptionId);

        UUID blockingDeclarationId = UUID.randomUUID();
        jdbc.update("""
                INSERT INTO nutrition.health_declaration
                    (id, patient_id, kind, allergen_id, status, severity)
                VALUES (?, ?, 'ALLERGY', ?, 'CONFIRMED', 'CRITICAL')
                """, blockingDeclarationId, patientId, allergenId);

        assertThatThrownBy(() -> procedures.publishPrescription(versionId, DOCTOR_ID))
                .isInstanceOf(DataAccessException.class);
        assertThat(statusOf(prescriptionId)).isEqualTo("DRAFT");

        jdbc.update("UPDATE nutrition.health_declaration SET status = 'INACTIVE' WHERE id = ?", blockingDeclarationId);
        procedures.publishPrescription(versionId, DOCTOR_ID);
        assertThat(statusOf(prescriptionId)).isEqualTo("ISSUED");
        assertThat(count("SELECT count(*) FROM nutrition.applied_prescription_day WHERE patient_id = ?", patientId))
                .isEqualTo(7);

        UUID reviewDeclarationId = UUID.randomUUID();
        jdbc.update("""
                INSERT INTO nutrition.health_declaration
                    (id, patient_id, kind, allergen_id, status, severity)
                VALUES (?, ?, 'ALLERGY', ?, 'PENDING', 'UNKNOWN')
                """, reviewDeclarationId, patientId, allergenId);

        String doctorToken = loginToken("bacsi1@nhom12.local");
        mvc.perform(post("/api/v1/declarations/" + reviewDeclarationId + "/reviews")
                        .header("Authorization", "Bearer " + doctorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(Map.of(
                                "result", "CONFIRMED",
                                "severity", "NON_CRITICAL",
                                "reply", "Đã xác nhận dị ứng với bệnh nhân"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CONFIRMED"));
        assertThat(count("""
                SELECT count(*) FROM nutrition.food_safety_review
                WHERE declaration_id = ? AND state = 'OPEN'
                """, reviewDeclarationId)).isEqualTo(7);

        LocalDate actualEnd = start.plusDays(2);
        procedures.closeOrStopPrescription(
                prescriptionId, DOCTOR_ID, PrescriptionStatus.STOPPED_EARLY,
                "Bệnh nhân chuyển phác đồ", actualEnd);
        assertThat(statusOf(prescriptionId)).isEqualTo("STOPPED_EARLY");
        assertThat(count("SELECT count(*) FROM nutrition.applied_prescription_day WHERE patient_id = ?", patientId))
                .isEqualTo(3);
        assertThat(count("""
                SELECT count(*) FROM nutrition.audit_event
                WHERE object_id = ? AND action = 'PRESCRIPTION_STOPPED_EARLY'
                """, prescriptionId)).isEqualTo(1);
    }

    @Test
    void addItemWithNullWarningCodeAndPublishCalendarIncludesItems() throws Exception {
        UUID patientId = UUID.randomUUID();
        UUID assignmentId = seedPatientAndAssignment(patientId);
        UUID allergenId = UUID.randomUUID();
        UUID foodVersionId = seedPublishedFood(allergenId);
        LocalDate start = LocalDate.now(VIETNAM_ZONE).plusDays(1);
        LocalDate end = start.plusDays(6);
        String doctorToken = loginToken("bacsi1@nhom12.local");

        JsonNode created = mapper.readTree(mvc.perform(post("/api/v1/prescriptions")
                        .header("Authorization", "Bearer " + doctorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(Map.of(
                                "assignmentId", assignmentId,
                                "start", start.toString(),
                                "end", end.toString(),
                                "targetKcal", 1800,
                                "proteinPercent", 25,
                                "carbPercent", 45,
                                "fatPercent", 30,
                                "waterMl", 2000))))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString());
        String versionId = created.get("id").asText();

        JsonNode day = mapper.readTree(mvc.perform(post("/api/v1/prescriptions/versions/" + versionId + "/days")
                        .header("Authorization", "Bearer " + doctorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(Map.of("planDate", start.toString()))))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString());
        String dayId = day.get("id").asText();

        mvc.perform(post("/api/v1/prescriptions/days/" + dayId + "/items")
                        .header("Authorization", "Bearer " + doctorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"slot\":\"BREAKFAST\",\"foodVersionId\":\"" + foodVersionId
                                + "\",\"quantity\":150,\"unit\":\"G\",\"warningCode\":null}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.slot").value("BREAKFAST"));

        mvc.perform(post("/api/v1/prescriptions/versions/" + versionId + "/publish")
                        .header("Authorization", "Bearer " + doctorToken))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("Mỗi ngày trong kỳ chỉ định phải có ít nhất 1 món ăn")));

        for (int i = 1; i < 7; i++) {
            mvc.perform(post("/api/v1/prescriptions/versions/" + versionId + "/days/copy")
                            .header("Authorization", "Bearer " + doctorToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(mapper.writeValueAsString(Map.of(
                                    "sourceDate", start.toString(),
                                    "targetDate", start.plusDays(i).toString()))))
                    .andExpect(status().isOk());
        }

        mvc.perform(post("/api/v1/prescriptions/versions/" + versionId + "/publish")
                        .header("Authorization", "Bearer " + doctorToken))
                .andExpect(status().isOk());

        String patientToken = loginToken("e2e3-" + patientId + "@test.local");
        mvc.perform(get("/api/v1/prescriptions/my-calendar")
                        .header("Authorization", "Bearer " + patientToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(7))
                .andExpect(jsonPath("$[0].items.length()").value(1))
                .andExpect(jsonPath("$[0].items[0].slot").value("BREAKFAST"));
    }

    @Test
    void stopEarlyOnStartDayWithoutJournalConvertsToCancelledAndAllowsRepublish() throws Exception {
        UUID patientId = UUID.randomUUID();
        UUID assignmentId = seedPatientAndAssignment(patientId);
        UUID allergenId = UUID.randomUUID();
        UUID foodVersionId = seedPublishedFood(allergenId);
        LocalDate start = LocalDate.now(VIETNAM_ZONE);
        UUID firstPrescriptionId = seedDraftPrescription(patientId, assignmentId, foodVersionId, start);
        UUID firstVersionId = jdbc.queryForObject(
                "SELECT id FROM nutrition.prescription_version WHERE prescription_id = ?",
                UUID.class, firstPrescriptionId);

        procedures.publishPrescription(firstVersionId, DOCTOR_ID);
        assertThat(statusOf(firstPrescriptionId)).isEqualTo("ISSUED");
        assertThat(count("SELECT count(*) FROM nutrition.applied_prescription_day WHERE patient_id = ?", patientId))
                .isEqualTo(7);

        procedures.closeOrStopPrescription(
                firstPrescriptionId,
                DOCTOR_ID,
                PrescriptionStatus.STOPPED_EARLY,
                "Đổi phác đồ trước khi bệnh nhân ghi nhật ký",
                null
        );
        assertThat(statusOf(firstPrescriptionId)).isEqualTo("CANCELLED");
        assertThat(jdbc.queryForObject(
                "SELECT actual_end_date FROM nutrition.prescription WHERE id = ?",
                Date.class, firstPrescriptionId)).isNull();
        assertThat(count("SELECT count(*) FROM nutrition.applied_prescription_day WHERE patient_id = ?", patientId))
                .isEqualTo(0);
        assertThat(count("""
                SELECT count(*) FROM nutrition.audit_event
                WHERE object_id = ? AND action = 'PRESCRIPTION_CANCELLED'
                """, firstPrescriptionId)).isEqualTo(1);

        UUID secondPrescriptionId = seedDraftPrescription(patientId, assignmentId, foodVersionId, start);
        UUID secondVersionId = jdbc.queryForObject(
                "SELECT id FROM nutrition.prescription_version WHERE prescription_id = ?",
                UUID.class, secondPrescriptionId);
        String doctorToken = loginToken("bacsi1@nhom12.local");
        mvc.perform(post("/api/v1/prescriptions/versions/" + secondVersionId + "/publish")
                        .header("Authorization", "Bearer " + doctorToken))
                .andExpect(status().isOk());
        assertThat(statusOf(secondPrescriptionId)).isEqualTo("ISSUED");
        assertThat(count("SELECT count(*) FROM nutrition.applied_prescription_day WHERE patient_id = ?", patientId))
                .isEqualTo(7);
    }

    private UUID seedPatientAndAssignment(UUID patientId) {
        String email = "e2e3-" + patientId + "@test.local";
        jdbc.update("""
                INSERT INTO nutrition.app_user
                    (id, role, full_name, email, phone, email_verified_at, phone_verified_at, password_hash, status)
                VALUES (?, 'PATIENT', 'Bệnh nhân E2E-3', ?, ?, now(), now(), ?, 'ACTIVE')
                """, patientId, email,
                "+8491" + String.format("%07d", Math.floorMod(patientId.hashCode(), 10_000_000)), BCRYPT_HASH);
        jdbc.update("""
                INSERT INTO nutrition.patient (id, baseline_height_cm, baseline_weight_kg)
                VALUES (?, 170.00, 68.00)
                """, patientId);
        UUID assignmentId = UUID.randomUUID();
        Integer freeSlot = jdbc.queryForObject("""
                SELECT s FROM generate_series(1, 30) s
                WHERE NOT EXISTS (
                    SELECT 1 FROM nutrition.assignment WHERE doctor_id = ? AND active_slot = s
                )
                ORDER BY s DESC LIMIT 1
                """, Integer.class, DOCTOR_ID);
        jdbc.update("""
                INSERT INTO nutrition.assignment
                    (id, patient_id, doctor_id, assigned_by, started_at, status, active_slot, reason)
                VALUES (?, ?, ?, ?, now() - interval '1 day', 'TRACKING', ?, 'E2E-3')
                """, assignmentId, patientId, DOCTOR_ID, HEAD_DOCTOR_ID, freeSlot);
        return assignmentId;
    }

    private UUID seedPublishedFood(UUID allergenId) {
        UUID groupId = UUID.randomUUID();
        UUID foodId = UUID.randomUUID();
        UUID versionId = UUID.randomUUID();
        jdbc.update("INSERT INTO nutrition.food_group (id, name) VALUES (?, ?)", groupId, "E2E-3 group " + groupId);
        jdbc.update("INSERT INTO nutrition.food (id, status) VALUES (?, 'AVAILABLE')", foodId);
        jdbc.update("""
                INSERT INTO nutrition.food_version
                    (id, food_id, version_no, food_group_id, name, base_unit, base_quantity,
                     kcal, protein_g, carb_g, fat_g, fiber_g, sugar_g, sodium_mg,
                     proposed_by, reviewed_by, reviewed_at, status)
                VALUES (?, ?, 1, ?, 'E2E-3 meal', 'G', 100, 120, 5, 20, 2, 1, 1, 20,
                        ?, ?, now(), 'PUBLISHED')
                """, versionId, foodId, groupId, DOCTOR_ID, HEAD_DOCTOR_ID);
        jdbc.update("INSERT INTO nutrition.allergen (id, name) VALUES (?, ?)", allergenId, "E2E-3 allergen " + allergenId);
        jdbc.update("INSERT INTO nutrition.food_allergen (food_version_id, allergen_id) VALUES (?, ?)", versionId, allergenId);
        return versionId;
    }

    private UUID seedDraftPrescription(UUID patientId, UUID assignmentId, UUID foodVersionId, LocalDate start) {
        UUID prescriptionId = UUID.randomUUID();
        UUID versionId = UUID.randomUUID();
        jdbc.update("""
                INSERT INTO nutrition.prescription
                    (id, patient_id, assignment_id, created_by, period_start, period_end)
                VALUES (?, ?, ?, ?, ?, ?)
                """, prescriptionId, patientId, assignmentId, DOCTOR_ID, Date.valueOf(start), Date.valueOf(start.plusDays(6)));
        jdbc.update("""
                INSERT INTO nutrition.prescription_version
                    (id, prescription_id, patient_id, version_no, effective_on, through_date,
                     target_kcal, protein_percent, carb_percent, fat_percent, water_ml, created_by)
                VALUES (?, ?, ?, 1, ?, ?, 1800, 20, 50, 30, 1500, ?)
                """, versionId, prescriptionId, patientId, Date.valueOf(start), Date.valueOf(start.plusDays(6)), DOCTOR_ID);
        for (int offset = 0; offset < 7; offset++) {
            UUID dayId = UUID.randomUUID();
            jdbc.update("""
                    INSERT INTO nutrition.prescription_day (id, version_id, patient_id, plan_date)
                    VALUES (?, ?, ?, ?)
                    """, dayId, versionId, patientId, Date.valueOf(start.plusDays(offset)));
            jdbc.update("""
                    INSERT INTO nutrition.prescription_item (day_id, slot, food_version_id, quantity, unit)
                    VALUES (?, 'BREAKFAST'::nutrition.meal_slot, ?, 100, 'G')
                    """, dayId, foodVersionId);
        }
        return prescriptionId;
    }

    private String statusOf(UUID prescriptionId) {
        return jdbc.queryForObject("SELECT status FROM nutrition.prescription WHERE id = ?", String.class, prescriptionId);
    }

    private int count(String sql, Object... args) {
        Integer value = jdbc.queryForObject(sql, Integer.class, args);
        return value == null ? 0 : value;
    }

    private String loginToken(String email) throws Exception {
        ResultActions response = mvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(Map.of("email", email, "password", DEMO_PASSWORD))))
                .andExpect(status().isOk());
        JsonNode body = mapper.readTree(response.andReturn().getResponse().getContentAsByteArray());
        return body.path("accessToken").asText();
    }
}
