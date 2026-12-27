package com.nhom12.nutrition.communication;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static com.nhom12.nutrition.communication.dto.ManageAppointmentRequest.AppointmentAction.*;

import com.nhom12.nutrition.auth.Role;
import com.nhom12.nutrition.communication.dto.CreateAppointmentRequest;
import com.nhom12.nutrition.communication.dto.ManageAppointmentRequest;
import com.nhom12.nutrition.doctor.AssignmentService;
import com.nhom12.nutrition.doctor.CurrentActor;
import com.nhom12.nutrition.doctor.TrackingPauseScheduler;
import com.nhom12.nutrition.doctor.TrackingPauseService;
import com.nhom12.nutrition.doctor.dto.CreateTrackingPauseRequest;
import com.nhom12.nutrition.doctor.dto.TrackingPauseDecisionRequest;
import com.nhom12.nutrition.doctor.dto.TrackingPauseDecisionRequest.PauseDecision;
import com.nhom12.nutrition.shared.error.BusinessException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.springframework.transaction.annotation.Propagation;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest(properties = {
        "spring.datasource.url=${AUTH_TEST_DATABASE_URL}",
        "spring.datasource.username=${AUTH_TEST_DATABASE_USERNAME:nutrition_test}",
        "spring.datasource.password=${AUTH_TEST_DATABASE_PASSWORD:nutrition_local_test}",
        "spring.flyway.enabled=true", "spring.flyway.locations=classpath:db/migration,classpath:db/seed",
        "spring.jpa.hibernate.ddl-auto=validate"
})
@ActiveProfiles("test")
@EnabledIfEnvironmentVariable(named = "AUTH_TEST_DATABASE_URL", matches = "jdbc:postgresql:.*")
@Transactional
class SchedulingRegressionTest {
    private static UUID user(int n) {
        return UUID.fromString("10000000-0000-4000-8000-00000000000" + n);
    }

    @Autowired AppointmentService appointments;
    @Autowired AssignmentService assignments;
    @Autowired jakarta.persistence.EntityManager entityManager;
    @Autowired TrackingPauseService pauses;
    @Autowired TrackingPauseScheduler scheduler;
    @Autowired JdbcTemplate db;
    private final Instant start = Instant.now().plus(45, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS);

    private UUID request(int patient) {
        return appointments.createAppointment(user(patient),
                new CreateAppointmentRequest(AppointmentRequestType.CONSULTATION, null, null, "test")).id();
    }

    private void confirm(UUID id, int doctor, Instant time) {
        appointments.manageAppointment(id, user(2),
                new ManageAppointmentRequest(CONFIRMED, time, time.plusSeconds(1800), user(doctor), null));
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void onlyOneConcurrentConfirmationCanReserveTheSameDoctor() throws Exception {
        UUID first = request(5);
        UUID second = request(6);
        var pool = Executors.newFixedThreadPool(2);
        var barrier = new CyclicBarrier(2);
        try {
            var a = pool.submit(() -> attemptConfirmation(first, barrier));
            var b = pool.submit(() -> attemptConfirmation(second, barrier));
            assertThat(java.util.List.of(a.get(15, TimeUnit.SECONDS), b.get(15, TimeUnit.SECONDS)))
                    .containsExactlyInAnyOrder("CONFIRMED", "APPOINTMENT_OVERLAP");
        } finally {
            pool.shutdownNow();
            appointments.cancelMyAppointment(first, user(5));
            appointments.cancelMyAppointment(second, user(6));
        }
    }

    private String attemptConfirmation(UUID id, CyclicBarrier barrier) throws Exception {
        barrier.await(10, TimeUnit.SECONDS);
        try {
            confirm(id, 3, start);
            return "CONFIRMED";
        } catch (BusinessException ex) {
            return ex.getCode();
        }
    }

    @Test
    void rejectsPastTime() {
        UUID id = request(5);
        assertThatThrownBy(() -> confirm(id, 3, Instant.now().minusSeconds(3600)))
                .hasFieldOrPropertyWithValue("code", "APPOINTMENT_IN_PAST");
    }

    @Test
    void cannotAcceptAfterDoctorIsLocked() {
        UUID id = request(5);
        appointments.manageAppointment(id, user(2),
                new ManageAppointmentRequest(NEEDS_INFORMATION, start, start.plusSeconds(1800), user(3), "Đổi giờ"));
        entityManager.flush();
        db.update("update nutrition.app_user set status='LOCKED' where id=?", user(3));
        entityManager.clear();
        assertThatThrownBy(() -> appointments.acceptProposedSlot(id, user(5)))
                .hasFieldOrPropertyWithValue("code", "DOCTOR_UNAVAILABLE");
    }

    @Test
    void acceptingProposalRechecksDoctorAvailability() {
        UUID id = request(5);
        appointments.manageAppointment(id, user(2),
                new ManageAppointmentRequest(NEEDS_INFORMATION, start, start.plusSeconds(1800), user(3), "Đổi giờ"));
        confirm(request(6), 3, start.plusSeconds(600));
        assertThatThrownBy(() -> appointments.acceptProposedSlot(id, user(5)))
                .isInstanceOf(BusinessException.class).hasFieldOrPropertyWithValue("code", "APPOINTMENT_OVERLAP");
    }

    @Test
    void adjacentSlotsAllowedButSamePatientCannotBookTwoDoctors() {
        confirm(request(5), 3, start);
        confirm(request(5), 3, start.plusSeconds(1800));
        UUID id = request(5);
        assertThatThrownBy(() -> confirm(id, 4, start))
                .isInstanceOf(BusinessException.class).hasFieldOrPropertyWithValue("code", "APPOINTMENT_OVERLAP");
    }

    @Test
    void cancellationReleasesSlotAndRemovesContactFromDoctorList() {
        UUID id = request(5);
        confirm(id, 3, start);
        appointments.cancelMyAppointment(id, user(5));
        assertThat(appointments.listForDoctor(user(3))).noneMatch(a -> a.id().equals(id));
        confirm(request(6), 3, start);
    }

    @Test
    void cannotFinishBeforeStart() {
        UUID id = request(5);
        confirm(id, 3, start);
        assertThatThrownBy(() -> appointments.manageAppointment(id, user(2),
                new ManageAppointmentRequest(NO_SHOW, null, null, null, null)))
                .hasFieldOrPropertyWithValue("code", "APPOINTMENT_NOT_STARTED");
    }

    @Test
    void informationOnlyClearsOldProposal() {
        UUID id = request(5);
        appointments.manageAppointment(id, user(2),
                new ManageAppointmentRequest(NEEDS_INFORMATION, start, start.plusSeconds(1800), user(3), "Đổi giờ"));
        var response = appointments.manageAppointment(id, user(2),
                new ManageAppointmentRequest(NEEDS_INFORMATION, null, null, null, "Bổ sung"));
        assertThat(response.confirmedStart()).isNull();
        assertThat(response.confirmedDoctorId()).isNull();
    }

    @Test
    void futurePauseKeepsSlotUntilStartAndDoesNotOverrideResume() {
        LocalDate today = LocalDate.now(TrackingPauseService.VN_ZONE);
        var pause = pauses.createPause(new CurrentActor(user(5), Role.PATIENT),
                new CreateTrackingPauseRequest(today.plusDays(1), today.plusDays(2), "Nghỉ", null));
        pauses.decidePause(pause.id(), new CurrentActor(user(3), Role.DOCTOR),
                new TrackingPauseDecisionRequest(PauseDecision.APPROVED, "Đồng ý"));
        String state = "select status from nutrition.assignment where id=?";
        scheduler.activateDuePauses();
        assertThat(db.queryForObject(state, String.class, pause.assignmentId())).isEqualTo("TRACKING");
        // Simulate yesterday's approval. PostgreSQL now() is fixed at transaction start.
        db.update("update nutrition.tracking_pause set start_date=?, reviewed_at=now()-interval '1 day' where id=?",
                today, pause.id());
        scheduler.activateDuePauses();
        assertThat(db.queryForObject(state, String.class, pause.assignmentId())).isEqualTo("PAUSED");
        assignments.resumeAssignment(pause.assignmentId(), user(3), Role.DOCTOR, "Phục hồi sớm");
        scheduler.activateDuePauses();
        assertThat(db.queryForObject(state, String.class, pause.assignmentId())).isEqualTo("TRACKING");
    }
}
