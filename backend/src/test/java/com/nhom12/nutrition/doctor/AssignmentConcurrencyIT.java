package com.nhom12.nutrition.doctor;

import static org.assertj.core.api.Assertions.assertThat;

import com.nhom12.nutrition.doctor.dto.AssignDoctorRequest;
import com.nhom12.nutrition.shared.error.BusinessException;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import javax.sql.DataSource;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/**
 * Kiểm thử đồng thời thật trên PostgreSQL cho giới hạn 30 ca {@code TRACKING} (BR-01).
 * Chỉ chạy khi đặt biến môi trường {@code NHOM12_IT_DB_URL}.
 */
@SpringBootTest
@EnabledIfEnvironmentVariable(named = "NHOM12_IT_DB_URL", matches = ".+")
class AssignmentConcurrencyIT {

    @DynamicPropertySource
    static void registerDbProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", () -> System.getenv("NHOM12_IT_DB_URL"));
        registry.add("spring.datasource.username", () -> envOrDefault("NHOM12_IT_DB_USER", "postgres"));
        registry.add("spring.datasource.password", () -> envOrDefault("NHOM12_IT_DB_PASSWORD", "postgres"));
        registry.add("spring.flyway.enabled", () -> "true");
        registry.add("spring.jpa.hibernate.ddl-auto", () -> "validate");
    }

    private static String envOrDefault(String name, String fallback) {
        String value = System.getenv(name);
        return (value == null || value.isBlank()) ? fallback : value;
    }

    @Autowired
    private AssignmentService assignmentService;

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
        AtomicInteger succeeded = new AtomicInteger();
        AtomicInteger conflicted = new AtomicInteger();

        ExecutorService pool = Executors.newFixedThreadPool(2);
        try {
            List<Callable<Void>> tasks = List.of(
                    () -> {
                        ready.countDown();
                        start.await(5, TimeUnit.SECONDS);
                        try {
                            assignmentService.assignOrTransfer(
                                    new AssignDoctorRequest(patient30, doctorId, "Ca 30"), headDoctorId);
                            succeeded.incrementAndGet();
                        } catch (BusinessException ex) {
                            if (ex.getStatus().value() == 409) {
                                conflicted.incrementAndGet();
                            } else {
                                throw ex;
                            }
                        }
                        return null;
                    },
                    () -> {
                        ready.countDown();
                        start.await(5, TimeUnit.SECONDS);
                        try {
                            assignmentService.assignOrTransfer(
                                    new AssignDoctorRequest(patient31, doctorId, "Ca 31"), headDoctorId);
                            succeeded.incrementAndGet();
                        } catch (BusinessException ex) {
                            if (ex.getStatus().value() == 409) {
                                conflicted.incrementAndGet();
                            } else {
                                throw ex;
                            }
                        }
                        return null;
                    }
            );
            List<Future<Void>> futures = new ArrayList<>();
            for (Callable<Void> task : tasks) {
                futures.add(pool.submit(task));
            }
            ready.await(5, TimeUnit.SECONDS);
            start.countDown();
            for (Future<Void> f : futures) {
                f.get(15, TimeUnit.SECONDS);
            }
        } finally {
            pool.shutdownNow();
        }

        assertThat(succeeded.get()).isEqualTo(1);
        assertThat(conflicted.get()).isEqualTo(1);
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
            ps.setString(5, "09" + Math.abs(id.hashCode() % 100000000));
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
                    (id, role, full_name, email, phone, phone_verified_at, password_hash, status)
                VALUES (?, 'PATIENT', ?, ?, ?, now(), '$2a$10$dummyhashdummyhashdummyhashdummyhashdummyhashdu', 'ACTIVE')
                """)) {
            ps.setObject(1, id);
            ps.setString(2, tag);
            ps.setString(3, tag + "@test.local");
            ps.setString(4, "08" + Math.abs(id.hashCode() % 100000000));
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
