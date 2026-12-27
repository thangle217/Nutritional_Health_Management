package com.nhom12.nutrition.communication;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.nhom12.nutrition.auth.AppUser;
import com.nhom12.nutrition.auth.AppUserRepository;
import com.nhom12.nutrition.auth.Role;
import com.nhom12.nutrition.doctor.RowLockService;
import com.nhom12.nutrition.communication.dto.AppointmentResponse;
import com.nhom12.nutrition.communication.dto.CreateAppointmentRequest;
import com.nhom12.nutrition.communication.dto.ManageAppointmentRequest;
import com.nhom12.nutrition.communication.dto.ManageAppointmentRequest.AppointmentAction;
import com.nhom12.nutrition.doctor.AssignmentRepository;
import com.nhom12.nutrition.doctor.Clinician;
import com.nhom12.nutrition.doctor.ClinicianRepository;
import com.nhom12.nutrition.intake.AuditEventRecorder;
import com.nhom12.nutrition.patient.PatientRepository;
import com.nhom12.nutrition.shared.error.BusinessException;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.beans.BeanUtils;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.test.util.ReflectionTestUtils;

@ExtendWith(MockitoExtension.class)
class AppointmentServiceTest {

    @Mock
    private AppointmentRepository appointmentRepository;
    @Mock
    private AssignmentRepository assignmentRepository;
    @Mock
    private ClinicianRepository clinicianRepository;
    @Mock
    private PatientRepository patientRepository;
    @Mock
    private AppUserRepository appUserRepository;
    @Mock
    private AuditEventRecorder auditEventRecorder;

    @Mock
    private RowLockService locks;
    private AppointmentService appointmentService;

    private final UUID patientId = UUID.randomUUID();
    private final UUID otherPatientId = UUID.randomUUID();
    private final UUID doctorId = UUID.randomUUID();
    private final UUID headDoctorId = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        appointmentService = new AppointmentService(
                appointmentRepository,
                assignmentRepository,
                clinicianRepository,
                patientRepository,
                appUserRepository,
                auditEventRecorder, locks
        );
    }

    @Test
    void rejectsCreateWhenPhoneNotVerified() {
        when(patientRepository.existsById(patientId)).thenReturn(true);
        AppUser unverified = BeanUtils.instantiateClass(AppUser.class);
        unverified.setPhone("0901111222");
        unverified.setPhoneVerifiedAt(null);
        when(appUserRepository.findById(patientId)).thenReturn(Optional.of(unverified));

        assertThatThrownBy(() -> appointmentService.createAppointment(
                patientId,
                new CreateAppointmentRequest(
                        AppointmentRequestType.INITIAL_EXAM,
                        Instant.parse("2026-12-10T02:00:00Z"),
                        Instant.parse("2026-12-10T02:30:00Z"),
                        "Khám lần đầu"
                )
        ))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> {
                    BusinessException be = (BusinessException) ex;
                    assertThat(be.getStatus()).isEqualTo(HttpStatus.UNPROCESSABLE_ENTITY);
                    assertThat(be.getCode()).isEqualTo("PHONE_NOT_VERIFIED");
                });
    }

    @Test
    void headDoctorProposesNewSlotAndPatientAcceptsToConfirmed() {
        UUID apptId = UUID.randomUUID();
        Appointment requested = Appointment.requested(
                patientId, null, patientId, AppointmentRequestType.CONSULTATION, null, null, "Tư vấn");
        ReflectionTestUtils.setField(requested, "id", apptId);

        when(appointmentRepository.findForUpdate(apptId)).thenReturn(Optional.of(requested));
        when(locks.lockActiveClinician(doctorId)).thenReturn(true);
        when(appointmentRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        Instant proposedStart = Instant.now().plusSeconds(86400);
        Instant proposedEnd = proposedStart.plusSeconds(1800);

        AppointmentResponse proposed = appointmentService.manageAppointment(
                apptId,
                headDoctorId,
                new ManageAppointmentRequest(
                        AppointmentAction.NEEDS_INFORMATION,
                        proposedStart,
                        proposedEnd,
                        doctorId,
                        "Đề xuất khung giờ 10:00 sáng thứ Bảy"
                )
        );

        assertThat(proposed.status()).isEqualTo(AppointmentStatus.NEEDS_INFORMATION);
        assertThat(proposed.confirmedStart()).isEqualTo(proposedStart);

        AppointmentResponse confirmed = appointmentService.acceptProposedSlot(apptId, patientId);
        assertThat(confirmed.status()).isEqualTo(AppointmentStatus.CONFIRMED);
        verify(auditEventRecorder).record(
                eq(patientId),
                eq("APPOINTMENT_CONFIRMED_BY_PATIENT"),
                eq("appointment"),
                eq(apptId),
                eq(patientId),
                eq(null),
                any()
        );
    }

    @Test
    void privacyRuleExposesPatientPhoneOnlyWhenVerifiedAndViewedByClinician() {
        Appointment appt = Appointment.requested(
                patientId, null, patientId, AppointmentRequestType.FOLLOW_UP, null, null, "Tái khám");
        appt.setConfirmedDoctorId(doctorId);
        appt.setStatus(AppointmentStatus.CONFIRMED);

        AppUser verifiedUser = BeanUtils.instantiateClass(AppUser.class);
        verifiedUser.setFullName("Bệnh nhân X");
        verifiedUser.setPhone("0909888777");
        verifiedUser.setPhoneVerifiedAt(Instant.now());

        Clinician doc = BeanUtils.instantiateClass(Clinician.class);
        doc.setId(doctorId);
        doc.setRole(Role.DOCTOR);
        doc.setWorkContact("02838123456");

        when(appUserRepository.findById(patientId)).thenReturn(Optional.of(verifiedUser));
        when(clinicianRepository.findById(doctorId)).thenReturn(Optional.of(doc));
        when(appointmentRepository.findByPatientIdOrderByCreatedAtDesc(patientId)).thenReturn(List.of(appt));
        when(appointmentRepository.findByConfirmedDoctorIdOrderByConfirmedStartAscCreatedAtDesc(doctorId))
                .thenReturn(List.of(appt));

        List<AppointmentResponse> patientView = appointmentService.listMyAppointments(patientId);
        assertThat(patientView.get(0).patientVerifiedPhone()).isNull();
        assertThat(patientView.get(0).doctorWorkContact()).isEqualTo("02838123456");

        List<AppointmentResponse> doctorView = appointmentService.listForDoctor(doctorId);
        assertThat(doctorView.get(0).patientVerifiedPhone()).isEqualTo("0909888777");

        // Unverified phone must remain hidden even for doctor
        verifiedUser.setPhoneVerifiedAt(null);
        List<AppointmentResponse> unverifiedView = appointmentService.listForDoctor(doctorId);
        assertThat(unverifiedView.get(0).patientVerifiedPhone()).isNull();
    }

    @Test
    void idorCancelThrows403() {
        UUID apptId = UUID.randomUUID();
        Appointment appt = Appointment.requested(
                otherPatientId, null, otherPatientId, AppointmentRequestType.INITIAL_EXAM, null, null, null);
        when(appointmentRepository.findForUpdate(apptId)).thenReturn(Optional.of(appt));

        assertThatThrownBy(() -> appointmentService.cancelMyAppointment(apptId, patientId))
                .isInstanceOf(AccessDeniedException.class);
    }
}
