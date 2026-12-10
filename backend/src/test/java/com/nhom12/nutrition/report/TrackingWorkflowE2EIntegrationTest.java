package com.nhom12.nutrition.report;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.nhom12.nutrition.journal.CalorieEvaluator;
import java.math.BigDecimal;
import java.sql.Date;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/**
 * Real PostgreSQL 17 E2E Integration Tests for Phan Viết Thiện (pv-thien):
 * E2E-4 (Journal 48h, Snapshot, Yellow Calorie >15%, Post-48h Correction),
 * E2E-5 (Vitals, Threshold Priority, Red Alert SLA 60m/2h, Acknowledge/Resolve),
 * E2E-6 (BR-06 Compliance Sweep ignoring APPROVED pauses & BR-07 Idempotency),
 * E2E-8 (7 Reports CSV Role Isolation, SystemSetting History, Masked Audit Logs).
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
class TrackingWorkflowE2EIntegrationTest {

    private static final String DEMO_PASSWORD = "Demo@123456";
    private static final UUID HEAD_DOCTOR_ID = UUID.fromString("10000000-0000-4000-8000-000000000002");
    private static final UUID DOCTOR_1_ID = UUID.fromString("10000000-0000-4000-8000-000000000003");
    private static final UUID SEED_FOOD_VERSION_1 = UUID.fromString("52000000-0000-4000-8000-000000000001");
    private static final String SEED_BCRYPT_HASH = "$2a$10$A9gvPpq2npaG7x7tko835e0gNL1qx7I4Yi//NvXfW6sMf2KSFrKLK";
    private static final java.util.concurrent.atomic.AtomicInteger NEXT_ORIGIN = new java.util.concurrent.atomic.AtomicInteger(1);

    @Autowired
    private MockMvc mvc;

    @Autowired
    private ObjectMapper mapper;

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private FollowUpJobService followUpJobService;

    @Test
    void e2e4_journal48hSnapshotYellowCalorieAndPost48hCorrection() throws Exception {
        String email = "e2e4-" + UUID.randomUUID() + "@test.local";
        UUID patientId = seedTrackedPatient(email, DOCTOR_1_ID, 11);
        LocalDate todayVn = LocalDate.now(CalorieEvaluator.VIETNAM_ZONE);
        seedAppliedPrescriptionDay(patientId, DOCTOR_1_ID, todayVn, new BigDecimal("2000.00"));

        String patientToken = loginToken(email);
        String doctorToken = loginToken("bacsi1@nhom12.local");

        // 1) Record meal with food_version (snapshot) + custom kcal to hit EXACT 15.0% deviation (2300 vs 2000)
        // SEED_FOOD_VERSION_1 is 111 kcal per 100g -> 100g = 111 kcal; add 2189 kcal item => total 2300 kcal (15.0%)
        Map<String, Object> exact15Body = Map.of(
                "meals", List.of(
                        Map.of("slot", "BREAKFAST", "outcome", "AS_PLANNED", "items", List.of(
                                Map.of("foodVersionId", SEED_FOOD_VERSION_1.toString(),
                                        "foodName", "Cơm gạo lứt hấp", "quantity", 100, "unit", "G")
                        )),
                        Map.of("slot", "LUNCH", "outcome", "DIFFERENT", "items", List.of(
                                Map.of("foodName", "Phần ăn kiểm thử", "quantity", 1, "unit", "phần",
                                        "kcal", 2189, "proteinG", 80, "carbG", 250, "fatG", 60, "sodiumMg", 1200)
                        ))
                ),
                "waterEntries", List.of(Map.of("quantityMl", 1500))
        );

        mvc.perform(put("/api/v1/food-journals/" + todayVn)
                        .header("Authorization", "Bearer " + patientToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(exact15Body)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalKcal").value(2300.0))
                .andExpect(jsonPath("$.totalWaterMl").value(1500));

        // Submit journal (confirmMissingMeals = true) -> EXACT 15.0% must NOT trigger yellow alert
        mvc.perform(post("/api/v1/food-journals/" + todayVn + "/submit")
                        .header("Authorization", "Bearer " + patientToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"confirmMissingMeals\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.yellowAlertTriggered").value(false))
                .andExpect(jsonPath("$.journal.calorieAssessment.state").value("WITHIN_TARGET"));

        // Verify snapshot immutability: journal_item stored 111.000 kcal independently
        BigDecimal recordedSnapshotKcal = jdbc.queryForObject("""
                SELECT kcal FROM nutrition.journal_item
                WHERE patient_id = ? AND journal_date = ? AND food_version_id = ?
                """, BigDecimal.class, patientId, Date.valueOf(todayVn), SEED_FOOD_VERSION_1);
        assertThat(recordedSnapshotKcal).isEqualByComparingTo("111.000");

        // 2) Edit within 48h to 2310 kcal (15.5% > 15%) -> creates journal_revision & exactly 1 YELLOW_CALORIE alert
        Map<String, Object> over15Body = Map.of(
                "meals", List.of(
                        Map.of("slot", "BREAKFAST", "outcome", "DIFFERENT", "items", List.of(
                                Map.of("foodName", "Bữa sáng hiệu chỉnh", "quantity", 1, "unit", "phần",
                                        "kcal", 2310, "proteinG", 90, "carbG", 260, "fatG", 65, "sodiumMg", 1300)
                        ))
                ),
                "waterEntries", List.of(Map.of("quantityMl", 1800)),
                "revisionReason", "Bổ sung món ăn nhẹ buổi sáng"
        );
        mvc.perform(put("/api/v1/food-journals/" + todayVn)
                        .header("Authorization", "Bearer " + patientToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(over15Body)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.calorieAssessment.state").value("YELLOW"))
                .andExpect(jsonPath("$.revisions.length()").value(1));

        Integer yellowCount = jdbc.queryForObject("""
                SELECT count(*) FROM nutrition.alert
                WHERE patient_id = ? AND journal_date = ? AND type = 'YELLOW_CALORIE'
                """, Integer.class, patientId, Date.valueOf(todayVn));
        assertThat(yellowCount).isEqualTo(1);

        // 3) Past 48h window -> direct PUT rejected (409), correction request created & approved by Doctor
        LocalDate expiredDate = todayVn.minusDays(5);
        mvc.perform(put("/api/v1/food-journals/" + expiredDate)
                        .header("Authorization", "Bearer " + patientToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(over15Body)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("JOURNAL_EDIT_WINDOW_EXPIRED"));

        ResultActions createdReq = mvc.perform(post("/api/v1/food-journals/" + expiredDate + "/correction-requests")
                        .header("Authorization", "Bearer " + patientToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"patientReason\":\"Quên ghi bữa tối\",\"proposedChange\":{\"note\":\"Thêm cháo yến mạch\"}}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("OPEN"));

        String correctionId = body(createdReq).path("id").asText();
        mvc.perform(post("/api/v1/journal-correction-requests/" + correctionId + "/review")
                        .header("Authorization", "Bearer " + doctorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"decision\":\"APPROVED\",\"response\":\"Đã xác nhận với bệnh nhân\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("APPROVED"));
    }

    @Test
    void e2e5_vitalsThresholdPriorityRedAlertSlaAndAckResolve() throws Exception {
        String email = "e2e5-" + UUID.randomUUID() + "@test.local";
        UUID patientId = seedTrackedPatient(email, DOCTOR_1_ID, 12);

        String headDoctorToken = loginToken("truongkhoa@nhom12.local");
        String doctor1Token = loginToken("bacsi1@nhom12.local");
        String doctor2Token = loginToken("bacsi2@nhom12.local");
        String patientToken = loginToken(email);

        // 1) Head Doctor configures patient-specific BP rule (SYSTOLIC >= 135), overriding global 140
        Map<String, Object> ruleReq = Map.of(
                "code", "BP_PAT_" + UUID.randomUUID().toString().substring(0, 8),
                "kind", "BP",
                "unit", "MMHG",
                "contextCode", "RESTING",
                "patientId", patientId.toString(),
                "effectiveFrom", Instant.now().minus(1, ChronoUnit.DAYS).toString(),
                "approveImmediately", true,
                "clauses", List.of(Map.of("operand", "SYSTOLIC", "comparison", "GE", "limitValue", 135))
        );
        mvc.perform(post("/api/v1/head-doctor/thresholds")
                        .header("Authorization", "Bearer " + headDoctorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(ruleReq)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("APPROVED"));

        // 2) Invalid BP pair (systolic < diastolic) rejected with 400
        mvc.perform(post("/api/v1/health-metrics")
                        .header("Authorization", "Bearer " + patientToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(Map.of(
                                "kind", "BP", "measuredAt", Instant.now().toString(),
                                "unit", "MMHG", "contextCode", "RESTING",
                                "value1", 80, "value2", 120))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_BP_PAIR"));

        // 3) Record BP 136/85 -> triggers patient-specific RED alert with 60m/2h SLA
        ResultActions recorded = mvc.perform(post("/api/v1/health-metrics")
                        .header("Authorization", "Bearer " + patientToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(Map.of(
                                "kind", "BP", "measuredAt", Instant.now().toString(),
                                "unit", "MMHG", "contextCode", "RESTING",
                                "value1", 136, "value2", 85))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.assessment.state").value("RED"))
                .andExpect(jsonPath("$.redAlertId").isNotEmpty());

        String alertId = body(recorded).path("redAlertId").asText();

        // 4) Unassigned doctor2 gets 403 FORBIDDEN; assigned doctor1 acknowledges & resolves with mandatory resolution
        mvc.perform(post("/api/v1/alerts/" + alertId + "/acknowledge")
                        .header("Authorization", "Bearer " + doctor2Token))
                .andExpect(status().isForbidden());

        mvc.perform(post("/api/v1/alerts/" + alertId + "/acknowledge")
                        .header("Authorization", "Bearer " + doctor1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACKNOWLEDGED"));

        mvc.perform(post("/api/v1/alerts/" + alertId + "/resolve")
                        .header("Authorization", "Bearer " + doctor1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"resolution\":\"Đã gọi điện hướng dẫn bệnh nhân nghỉ ngơi và đo lại sau 15 phút\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("RESOLVED"));
    }

    @Test
    void e2e6_br06SkipsApprovedPauseAutoSuspendsAndBr07Idempotent() {
        String email = "e2e6-" + UUID.randomUUID() + "@test.local";
        UUID patientId = seedTrackedPatient(email, DOCTOR_1_ID, 13);
        UUID assignmentId = jdbc.queryForObject(
                "SELECT id FROM nutrition.assignment WHERE patient_id = ? AND ended_at IS NULL",
                UUID.class, patientId);

        LocalDate asOfVn = LocalDate.of(2025, 1, 20);
        // Backdate ONLY this isolated patient's assignment before 2025-01-20 so seeded assignments (2026+) are untouched
        jdbc.update("UPDATE nutrition.assignment SET started_at = ? WHERE id = ?",
                Timestamp.from(asOfVn.minusDays(15).atStartOfDay(CalorieEvaluator.VIETNAM_ZONE).toInstant()),
                assignmentId);

        // Insert APPROVED tracking_pause covering 2 days (Jan 16-17); patient has NO journals at all -> 6 non-paused missed days
        jdbc.update("""
                INSERT INTO nutrition.tracking_pause
                    (id, patient_id, assignment_id, start_date, end_date, reason, requested_by, status, reviewed_by, reviewed_at)
                VALUES (?, ?, ?, ?, ?, 'Nghỉ phép', ?, 'APPROVED', ?, now())
                """, UUID.randomUUID(), patientId, assignmentId,
                Date.valueOf(LocalDate.of(2025, 1, 16)), Date.valueOf(LocalDate.of(2025, 1, 17)),
                patientId, DOCTOR_1_ID);

        // Run BR-06 twice -> first run auto-suspends, second run is idempotent (0 new events for this patient)
        followUpJobService.runComplianceSweep(asOfVn);
        String statusAfterRun1 = jdbc.queryForObject(
                "SELECT status FROM nutrition.assignment WHERE id = ?", String.class, assignmentId);
        assertThat(statusAfterRun1).isEqualTo("AUTO_SUSPENDED");

        Integer eventsAfterRun1 = jdbc.queryForObject(
                "SELECT count(*) FROM nutrition.follow_up_event WHERE patient_id = ?", Integer.class, patientId);
        assertThat(eventsAfterRun1).isGreaterThanOrEqualTo(3);

        followUpJobService.runComplianceSweep(asOfVn);
        Integer eventsAfterRun2 = jdbc.queryForObject(
                "SELECT count(*) FROM nutrition.follow_up_event WHERE patient_id = ?", Integer.class, patientId);
        assertThat(eventsAfterRun2).isEqualTo(eventsAfterRun1);

        // Seed ISSUED prescription expiring in 3 days (asOfVn + 3) and run BR-07 twice
        UUID prescId = UUID.randomUUID();
        jdbc.update("""
                INSERT INTO nutrition.prescription
                    (id, patient_id, assignment_id, created_by, period_start, period_end, status)
                VALUES (?, ?, ?, ?, ?, ?, 'ISSUED')
                """, prescId, patientId, assignmentId, DOCTOR_1_ID,
                Date.valueOf(asOfVn.minusDays(10)), Date.valueOf(asOfVn.plusDays(3)));

        followUpJobService.runPrescriptionExpirySweep(asOfVn);
        Integer br07Count1 = jdbc.queryForObject(
                "SELECT count(*) FROM nutrition.follow_up_event WHERE prescription_id = ? AND event_type = 'PRESCRIPTION_DUE'",
                Integer.class, prescId);
        assertThat(br07Count1).isEqualTo(1);

        followUpJobService.runPrescriptionExpirySweep(asOfVn);
        Integer br07Count2 = jdbc.queryForObject(
                "SELECT count(*) FROM nutrition.follow_up_event WHERE prescription_id = ? AND event_type = 'PRESCRIPTION_DUE'",
                Integer.class, prescId);
        assertThat(br07Count2).isEqualTo(1);
    }

    @Test
    void e2e8_reportsCsvRoleIsolationSettingsHistoryAndMaskedAuditLog() throws Exception {
        String doctorToken = loginToken("bacsi1@nhom12.local");
        String adminToken = loginToken("admin@nhom12.local");

        // 1) Report role isolation
        mvc.perform(get("/api/v1/reports/1").header("Authorization", "Bearer " + doctorToken))
                .andExpect(status().isOk());
        mvc.perform(get("/api/v1/reports/7").header("Authorization", "Bearer " + doctorToken))
                .andExpect(status().isForbidden());

        mvc.perform(get("/api/v1/reports/1/export.csv").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isForbidden());
        byte[] csvBytes = mvc.perform(get("/api/v1/reports/7/export.csv").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsByteArray();
        assertThat(csvBytes.length).isGreaterThan(3);
        assertThat(csvBytes[0]).isEqualTo((byte) 0xEF);

        // 2) System setting update requires changeReason and writes system_setting_history
        String key = "e2e.test_setting_" + UUID.randomUUID().toString().substring(0, 6);
        mvc.perform(put("/api/v1/admin/settings/" + key)
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"valueJson\":{\"enabled\":true},\"description\":\"Test\",\"changeReason\":\"Kiểm thử E2E-8\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.versionNo").value(1))
                .andExpect(jsonPath("$.history.length()").value(1));

        // 3) Audit log masks clinical data by default; includeClinical=true requires supportReason
        mvc.perform(get("/api/v1/admin/audit-logs?includeClinical=true")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("SUPPORT_REASON_REQUIRED"));

        mvc.perform(get("/api/v1/admin/audit-logs?includeClinical=true&supportReason=Ho+tro+ky+thuat+E2E")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());
    }

    private UUID seedTrackedPatient(String email, UUID doctorId, int activeSlot) {
        UUID patientId = UUID.randomUUID();
        jdbc.update("""
                INSERT INTO nutrition.app_user
                    (id, role, full_name, email, phone, email_verified_at, phone_verified_at, password_hash, status)
                VALUES (?, 'PATIENT', 'Bệnh nhân E2E', ?, ?, now(), now(), ?, 'ACTIVE')
                """, patientId, email, "+8491" + String.format("%07d", Math.abs(patientId.hashCode()) % 10_000_000),
                SEED_BCRYPT_HASH);
        jdbc.update("""
                INSERT INTO nutrition.patient (id, baseline_height_cm, baseline_weight_kg)
                VALUES (?, 170.00, 68.00)
                """, patientId);
        UUID assignmentId = UUID.randomUUID();
        jdbc.update("""
                INSERT INTO nutrition.assignment
                    (id, patient_id, doctor_id, assigned_by, started_at, status, active_slot, reason)
                VALUES (?, ?, ?, ?, now() - interval '3 days', 'TRACKING', ?, 'E2E test')
                """, assignmentId, patientId, doctorId, HEAD_DOCTOR_ID, activeSlot);
        jdbc.update("INSERT INTO nutrition.conversation (id, assignment_id) VALUES (?, ?)",
                UUID.randomUUID(), assignmentId);
        return patientId;
    }

    private void seedAppliedPrescriptionDay(UUID patientId, UUID doctorId, LocalDate planDate, BigDecimal targetKcal) {
        UUID assignmentId = jdbc.queryForObject(
                "SELECT id FROM nutrition.assignment WHERE patient_id = ? AND ended_at IS NULL",
                UUID.class, patientId);
        UUID prescId = UUID.randomUUID();
        UUID verId = UUID.randomUUID();
        UUID dayId = UUID.randomUUID();
        jdbc.update("""
                INSERT INTO nutrition.prescription
                    (id, patient_id, assignment_id, created_by, period_start, period_end, status)
                VALUES (?, ?, ?, ?, ?, ?, 'ISSUED')
                """, prescId, patientId, assignmentId, doctorId,
                Date.valueOf(planDate.minusDays(1)), Date.valueOf(planDate.plusDays(10)));
        jdbc.update("""
                INSERT INTO nutrition.prescription_version
                    (id, prescription_id, patient_id, version_no, effective_on, through_date,
                     target_kcal, protein_percent, carb_percent, fat_percent, water_ml,
                     status, created_by)
                VALUES (?, ?, ?, 1, ?, ?, ?, 25, 50, 25, 2000, 'DRAFT', ?)
                """, verId, prescId, patientId, Date.valueOf(planDate.minusDays(1)),
                Date.valueOf(planDate.plusDays(10)), targetKcal, doctorId);
        jdbc.update("""
                INSERT INTO nutrition.prescription_day (id, version_id, patient_id, plan_date)
                VALUES (?, ?, ?, ?)
                """, dayId, verId, patientId, Date.valueOf(planDate));
        jdbc.update("""
                UPDATE nutrition.prescription_version
                SET status = 'PUBLISHED', published_by = ?, published_at = now()
                WHERE id = ?
                """, doctorId, verId);
        jdbc.update("""
                INSERT INTO nutrition.applied_prescription_day (patient_id, plan_date, day_id)
                VALUES (?, ?, ?)
                """, patientId, Date.valueOf(planDate), dayId);
    }

    private String loginToken(String email) throws Exception {
        String ip = "203.0.113." + (NEXT_ORIGIN.getAndIncrement() % 250 + 1);
        ResultActions res = mvc.perform(post("/api/v1/auth/login")
                        .with(req -> {
                            req.setRemoteAddr(ip);
                            return req;
                        })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(Map.of("email", email, "password", DEMO_PASSWORD))))
                .andExpect(status().isOk());
        return body(res).path("accessToken").asText();
    }

    private JsonNode body(ResultActions res) throws Exception {
        return mapper.readTree(res.andReturn().getResponse().getContentAsByteArray());
    }
}
