package com.nhom12.nutrition.doctor;

import static org.assertj.core.api.Assertions.assertThat;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.nhom12.nutrition.doctor.dto.AssignDoctorRequest;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import javax.sql.DataSource;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;

/**
 * Kiá»ƒm thá»­ Ä‘á»“ng thá»i tháº­t trĂªn PostgreSQL cho giá»›i háº¡n 30 ca {@code TRACKING} (BR-01).
 * Chá»‰ cháº¡y khi Ä‘áº·t biáº¿n mĂ´i trÆ°á»ng {@code NHOM12_IT_DB_URL}.
 */
@SpringBootTest
@AutoConfigureMockMvc
@EnabledIfEnvironmentVariable(named = "AUTH_TEST_DATABASE_URL", matches = "jdbc:postgresql:.*")
class AssignmentConcurrencyIntegrationTest {

    @DynamicPropertySource
    static void registerDbProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", () -> envOrDefault("AUTH_TEST_DATABASE_URL", envOrDefault("NHOM12_IT_DB_URL", "")));
        registry.add("spring.datasource.username", () -> envOrDefault("AUTH_TEST_DATABASE_USERNAME", envOrDefault("NHOM12_IT_DB_USER", "nutrition_test")));
        registry.add("spring.datasource.password", () -> envOrDefault("AUTH_TEST_DATABASE_PASSWORD", envOrDefault("NHOM12_IT_DB_PASSWORD", "nutrition_local_test")));
        registry.add("spring.flyway.enabled", () -> "true");
        registry.add("spring.jpa.hibernate.ddl-auto", () -> "validate");
    }

    private static String envOrDefault(String name, String fallback) {
        String value = System.getenv(name);
        return (value == null || value.isBlank()) ? fallback : value;
    }

    @Autowired
    private MockMvc mvc;

    @Autowired
    private ObjectMapper mapper;

    @Autowired
    private AssignmentRepository assignmentRepository;

    @Autowired
    private DataSource dataSource;

    @Test
    void twoConcurrentAssignmentsFor30thAnd31stPatientAllowOnlyOne() throws Exception {
        UUID headDoctorId = UUID.randomUUID();
        UUID doctorId = UUID.randomUUID();
        UUID patient30 = UUID.randomUUID();
        UUID patient31 = UUID.randomUUID();

        seedDoctorWith29PatientsAndTwoVerifiedCandidates(headDoctorId, doctorId, patient30, patient31);

        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);
        ExecutorService pool = Executors.newFixedThreadPool(2);
        try {
            List<Future<Integer>> responses = new ArrayList<>();
            for (UUID patient : List.of(patient30, patient31)) {
                responses.add(pool.submit(() -> {
                    ready.countDown();
                    assertThat(start.await(10, TimeUnit.SECONDS)).isTrue();
                    var response = mvc.perform(post("/api/v1/head-doctor/assignments")
                            .with(user(headDoctorId.toString()).roles("HEAD_DOCTOR"))
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(mapper.writeValueAsBytes(new AssignDoctorRequest(patient, doctorId, "BR-01"))))
                            .andReturn().getResponse();
                    if (response.getStatus() == 409) {
                        assertThat(mapper.readTree(response.getContentAsByteArray()).get("code").asText())
                                .isEqualTo("DOCTOR_CAPACITY_FULL");
                    }
                    return response.getStatus();
                }));
            }
            assertThat(ready.await(10, TimeUnit.SECONDS)).isTrue();
            start.countDown();
            assertThat(List.of(responses.get(0).get(20, TimeUnit.SECONDS), responses.get(1).get(20, TimeUnit.SECONDS)))
                    .containsExactlyInAnyOrder(201, 409);
        } finally {
            pool.shutdownNow();
        }
        assertThat(assignmentRepository.countByDoctorIdAndStatusAndEndedAtIsNull(
                doctorId, AssignmentStatus.TRACKING)).isEqualTo(30);
    }

    private void seedDoctorWith29PatientsAndTwoVerifiedCandidates(
            UUID headDoctorId,
            UUID doctorId,
            UUID patient30,
            UUID patient31
    ) throws SQLException {
        try (Connection conn = dataSource.getConnection()) {
            conn.setAutoCommit(false);
            try {
                insertClinician(conn, headDoctorId, "HEAD_DOCTOR", "it-hd-" + headDoctorId);
                insertClinician(conn, doctorId, "DOCTOR", "it-doc-" + doctorId);

                for (int i = 1; i <= 29; i++) {
                    UUID pid = UUID.randomUUID();
                    insertPatient(conn, pid, "it-p" + i + "-" + pid);
                    try (PreparedStatement ps = conn.prepareStatement("""
                            INSERT INTO nutrition.assignment
                                (patient_id, doctor_id, assigned_by, status, active_slot, reason)
                            VALUES (?, ?, ?, 'TRACKING', ?, 'seed-29')
                            """)) {
                        ps.setObject(1, pid);
                        ps.setObject(2, doctorId);
                        ps.setObject(3, headDoctorId);
                        ps.setShort(4, (short) i);
                        ps.executeUpdate();
                    }
                }

                insertPatientWithVerifiedIntake(conn, patient30, headDoctorId);
                insertPatientWithVerifiedIntake(conn, patient31, headDoctorId);
                conn.commit();
            } catch (SQLException ex) {
                conn.rollback();
                throw ex;
            }
        }
    }

    private void insertClinician(Connection conn, UUID id, String role, String tag) throws SQLException {
        try (PreparedStatement ps = conn.prepareStatement("""
                INSERT INTO nutrition.app_user
                    (id, role, full_name, email, phone, password_hash, status)
                VALUES (?, ?, ?, ?, ?, '$2a$10$dummyhashdummyhashdummyhashdummyhashdummyhashdu', 'ACTIVE')
                """)) {
            ps.setObject(1, id);
            ps.setString(2, role);
            ps.setString(3, tag);
            ps.setString(4, tag + "@test.local");
            ps.setString(5, "+84900000001");
            ps.executeUpdate();
        }
        try (PreparedStatement ps = conn.prepareStatement(
                "INSERT INTO nutrition.clinician (id, role) VALUES (?, ?)")) {
            ps.setObject(1, id);
            ps.setString(2, role);
            ps.executeUpdate();
        }
    }

    private void insertPatient(Connection conn, UUID id, String tag) throws SQLException {
        try (PreparedStatement ps = conn.prepareStatement("""
                INSERT INTO nutrition.app_user
                    (id, role, full_name, email, phone, phone_verified_at, email_verified_at, password_hash, status)
                VALUES (?, 'PATIENT', ?, ?, ?, now(), now(), '$2a$10$dummyhashdummyhashdummyhashdummyhashdummyhashdu', 'ACTIVE')
                """)) {
            ps.setObject(1, id);
            ps.setString(2, tag);
            ps.setString(3, tag + "@test.local");
            ps.setString(4, "+84800000001");
            ps.executeUpdate();
        }
        try (PreparedStatement ps = conn.prepareStatement("INSERT INTO nutrition.patient (id) VALUES (?)")) {
            ps.setObject(1, id);
            ps.executeUpdate();
        }
    }

    private void insertPatientWithVerifiedIntake(Connection conn, UUID patientId, UUID reviewerId)
            throws SQLException {
        insertPatient(conn, patientId, "it-cand-" + patientId);
        try (PreparedStatement ps = conn.prepareStatement("""
                INSERT INTO nutrition.patient_intake
                    (patient_id, previously_examined_here, status, submitted_at, reviewed_by, reviewed_at)
                VALUES (?, false, 'VERIFIED', now(), ?, now())
                """)) {
            ps.setObject(1, patientId);
            ps.setObject(2, reviewerId);
            ps.executeUpdate();
        }
    }
}
