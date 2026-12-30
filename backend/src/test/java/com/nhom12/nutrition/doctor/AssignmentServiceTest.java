package com.nhom12.nutrition.doctor;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.nhom12.nutrition.audit.SystemSettingRepository;
import com.nhom12.nutrition.communication.Conversation;
import com.nhom12.nutrition.communication.ConversationRepository;
import com.nhom12.nutrition.communication.NotificationOutboxService;
import com.nhom12.nutrition.communication.NotificationOutboxService.Channel;
import com.nhom12.nutrition.communication.NotificationOutboxService.Source;
import com.nhom12.nutrition.doctor.dto.AssignDoctorRequest;
import com.nhom12.nutrition.doctor.dto.AssignmentResponse;
import com.nhom12.nutrition.intake.AuditEventRecorder;
import com.nhom12.nutrition.intake.PatientIntakeRepository;
import com.nhom12.nutrition.patient.IntakeStatus;
import com.nhom12.nutrition.shared.error.BusinessException;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InOrder;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.test.util.ReflectionTestUtils;

@ExtendWith(MockitoExtension.class)
class AssignmentServiceTest {

    @Mock
    private AssignmentRepository assignmentRepository;
    @Mock
    private ClinicianRepository clinicianRepository;
    @Mock
    private TrackingEventRepository trackingEventRepository;
    @Mock
    private PatientIntakeRepository patientIntakeRepository;
    @Mock
    private ConversationRepository conversationRepository;
    @Mock
    private SystemSettingRepository systemSettingRepository;
    @Mock
    private RowLockService rowLockService;
    @Mock
    private AuditEventRecorder auditEventRecorder;

    private AssignmentService assignmentService;
    @Mock
    private AlertHandoffService alertHandoff;
    @Mock
    private TrackingPauseRepository trackingPauseRepository;
    @Mock
    private NotificationOutboxService notificationOutboxService;

    private final UUID patientId = UUID.randomUUID();
    private final UUID doctorId = UUID.randomUUID();
    private final UUID oldDoctorId = UUID.randomUUID();
    private final UUID headDoctorId = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        assignmentService = new AssignmentService(
                assignmentRepository,
                clinicianRepository,
                trackingEventRepository,
                patientIntakeRepository,
                conversationRepository,
                systemSettingRepository,
                rowLockService,
                auditEventRecorder,
                alertHandoff,
                trackingPauseRepository,
                notificationOutboxService
        );
    }

    @Test
    void newAssignmentFailsWhenIntakeNotVerified() {
        when(rowLockService.lockPatient(patientId)).thenReturn(true);
        when(rowLockService.lockActiveClinician(doctorId)).thenReturn(true);
        when(assignmentRepository.findByPatientIdAndEndedAtIsNull(patientId)).thenReturn(Optional.empty());
        when(patientIntakeRepository.existsByPatientIdAndStatus(patientId, IntakeStatus.VERIFIED)).thenReturn(false);

        assertThatThrownBy(() -> assignmentService.assignOrTransfer(
                new AssignDoctorRequest(patientId, doctorId, "Phân công mới"), headDoctorId))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> {
                    BusinessException be = (BusinessException) ex;
                    assertThat(be.getStatus()).isEqualTo(HttpStatus.UNPROCESSABLE_ENTITY);
                    assertThat(be.getCode()).isEqualTo("INTAKE_NOT_VERIFIED");
                });
    }

    @Test
    void assignLocksPatientBeforeClinicianAndPicksSmallestFreeSlot() {
        when(rowLockService.lockPatient(patientId)).thenReturn(true);
        when(rowLockService.lockActiveClinician(doctorId)).thenReturn(true);
        when(assignmentRepository.findByPatientIdAndEndedAtIsNull(patientId)).thenReturn(Optional.empty());
        when(patientIntakeRepository.existsByPatientIdAndStatus(patientId, IntakeStatus.VERIFIED)).thenReturn(true);
        when(systemSettingRepository.findById(AssignmentService.MAX_ACTIVE_PATIENTS_KEY))
                .thenReturn(Optional.empty());

        List<Assignment> occupied = List.of(
                existingTracking(UUID.randomUUID(), doctorId, (short) 1),
                existingTracking(UUID.randomUUID(), doctorId, (short) 2),
                existingTracking(UUID.randomUUID(), doctorId, (short) 4)
        );
        when(assignmentRepository.findByDoctorIdAndStatusAndEndedAtIsNullOrderByActiveSlotAsc(
                doctorId, AssignmentStatus.TRACKING)).thenReturn(occupied);

        when(assignmentRepository.saveAndFlush(any())).thenAnswer(inv -> {
            Assignment a = inv.getArgument(0);
            ReflectionTestUtils.setField(a, "id", UUID.randomUUID());
            return a;
        });
        when(conversationRepository.save(any())).thenAnswer(inv -> {
            Conversation c = inv.getArgument(0);
            ReflectionTestUtils.setField(c, "id", UUID.randomUUID());
            return c;
        });

        AssignmentResponse res = assignmentService.assignOrTransfer(
                new AssignDoctorRequest(patientId, doctorId, "Phân công ban đầu"), headDoctorId);

        assertThat(res.activeSlot()).isEqualTo((short) 3);
        assertThat(res.status()).isEqualTo(AssignmentStatus.TRACKING);
        assertThat(res.transferred()).isFalse();
        assertThat(res.conversationId()).isNotNull();

        InOrder order = inOrder(rowLockService);
        order.verify(rowLockService).lockPatient(patientId);
        order.verify(rowLockService).lockActiveClinician(doctorId);
        verify(notificationOutboxService).enqueue(
                patientId, Channel.IN_APP, "ASSIGNMENT_CREATED:" + res.id(), Source.WORKFLOW, res.id());
        verify(notificationOutboxService).enqueue(
                doctorId, Channel.IN_APP, "ASSIGNMENT_CREATED:" + res.id(), Source.WORKFLOW, res.id());
    }

    @Test
    void assignRejects31stCaseWith409DoctorCapacityFull() {
        when(rowLockService.lockPatient(patientId)).thenReturn(true);
        when(rowLockService.lockActiveClinician(doctorId)).thenReturn(true);
        when(assignmentRepository.findByPatientIdAndEndedAtIsNull(patientId)).thenReturn(Optional.empty());
        when(patientIntakeRepository.existsByPatientIdAndStatus(patientId, IntakeStatus.VERIFIED)).thenReturn(true);
        when(systemSettingRepository.findById(AssignmentService.MAX_ACTIVE_PATIENTS_KEY))
                .thenReturn(Optional.empty());

        List<Assignment> thirtyCases = new ArrayList<>();
        for (short s = 1; s <= 30; s++) {
            thirtyCases.add(existingTracking(UUID.randomUUID(), doctorId, s));
        }
        when(assignmentRepository.findByDoctorIdAndStatusAndEndedAtIsNullOrderByActiveSlotAsc(
                doctorId, AssignmentStatus.TRACKING)).thenReturn(thirtyCases);

        assertThatThrownBy(() -> assignmentService.assignOrTransfer(
                new AssignDoctorRequest(patientId, doctorId, "Ca thứ 31"), headDoctorId))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> {
                    BusinessException be = (BusinessException) ex;
                    assertThat(be.getStatus()).isEqualTo(HttpStatus.CONFLICT);
                    assertThat(be.getCode()).isEqualTo("DOCTOR_CAPACITY_FULL");
                });

        verify(assignmentRepository, never()).saveAndFlush(any());
    }

    @Test
    void transferEndsOldAssignmentCreatesNewConversationAndAudit() {
        UUID oldAssignmentId = UUID.randomUUID();
        Assignment oldAssignment = existingTracking(oldAssignmentId, oldDoctorId, (short) 5);
        oldAssignment.setPatientId(patientId);

        when(rowLockService.lockPatient(patientId)).thenReturn(true);
        when(rowLockService.lockActiveClinician(doctorId)).thenReturn(true);
        when(assignmentRepository.findByPatientIdAndEndedAtIsNull(patientId)).thenReturn(Optional.of(oldAssignment));
        when(systemSettingRepository.findById(AssignmentService.MAX_ACTIVE_PATIENTS_KEY))
                .thenReturn(Optional.empty());
        when(assignmentRepository.findByDoctorIdAndStatusAndEndedAtIsNullOrderByActiveSlotAsc(
                doctorId, AssignmentStatus.TRACKING)).thenReturn(List.of());

        when(assignmentRepository.saveAndFlush(any())).thenAnswer(inv -> {
            Assignment a = inv.getArgument(0);
            if (a.getId() == null) {
                ReflectionTestUtils.setField(a, "id", UUID.randomUUID());
            }
            return a;
        });
        when(conversationRepository.save(any())).thenAnswer(inv -> {
            Conversation c = inv.getArgument(0);
            ReflectionTestUtils.setField(c, "id", UUID.randomUUID());
            return c;
        });

        AssignmentResponse res = assignmentService.assignOrTransfer(
                new AssignDoctorRequest(patientId, doctorId, "Điều chuyển bác sĩ"), headDoctorId);

        assertThat(oldAssignment.getStatus()).isEqualTo(AssignmentStatus.ENDED);
        assertThat(oldAssignment.getEndedAt()).isNotNull();
        assertThat(oldAssignment.getActiveSlot()).isNull();

        assertThat(res.transferred()).isTrue();
        assertThat(res.doctorId()).isEqualTo(doctorId);
        assertThat(res.activeSlot()).isEqualTo((short) 1);
        assertThat(res.conversationId()).isNotNull();

        verify(auditEventRecorder).record(
                eq(headDoctorId),
                eq("ASSIGNMENT_TRANSFERRED"),
                eq("assignment"),
                eq(res.id()),
                eq(patientId),
                eq("Điều chuyển bác sĩ"),
                any()
        );
        verify(notificationOutboxService).enqueue(
                patientId, Channel.IN_APP, "ASSIGNMENT_TRANSFERRED:" + res.id(), Source.WORKFLOW, res.id());
        verify(notificationOutboxService).enqueue(
                doctorId, Channel.IN_APP, "ASSIGNMENT_TRANSFERRED:" + res.id(), Source.WORKFLOW, res.id());
        verify(notificationOutboxService).enqueue(
                oldDoctorId, Channel.IN_APP, "ASSIGNMENT_TRANSFERRED:" + res.id(), Source.WORKFLOW, res.id());
        verify(trackingPauseRepository).findByAssignmentIdAndStatus(oldAssignmentId, TrackingPauseStatus.PENDING);
        verify(trackingPauseRepository).findByAssignmentIdAndStatusAndEndDateGreaterThanEqual(
                eq(oldAssignmentId), eq(TrackingPauseStatus.APPROVED), any());
    }

    @Test
    void accessGuardBlocksOldDoctorAfterTransfer() {
        AssignmentAccessGuard guard = new AssignmentAccessGuard(assignmentRepository);
        when(assignmentRepository.existsByPatientIdAndDoctorIdAndEndedAtIsNull(patientId, oldDoctorId))
                .thenReturn(false);

        assertThatThrownBy(() -> guard.requireActiveDoctor(oldDoctorId, patientId))
                .isInstanceOf(AccessDeniedException.class);
    }

    private Assignment existingTracking(UUID id, UUID docId, short slot) {
        Assignment assignment = new Assignment(patientId, docId, headDoctorId, AssignmentStatus.TRACKING, slot, "init");
        ReflectionTestUtils.setField(assignment, "id", id);
        return assignment;
    }
}
