package com.nhom12.nutrition.doctor;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.nhom12.nutrition.audit.SystemSettingRepository;
import com.nhom12.nutrition.auth.AppUserRepository;
import com.nhom12.nutrition.auth.Role;
import com.nhom12.nutrition.communication.Conversation;
import com.nhom12.nutrition.communication.ConversationRepository;
import com.nhom12.nutrition.communication.NotificationOutboxService;
import com.nhom12.nutrition.communication.NotificationOutboxService.Channel;
import com.nhom12.nutrition.communication.NotificationOutboxService.Source;
import com.nhom12.nutrition.doctor.dto.AssignmentResponse;
import com.nhom12.nutrition.doctor.dto.CreateTrackingPauseRequest;
import com.nhom12.nutrition.doctor.dto.TrackingPauseDecisionRequest;
import com.nhom12.nutrition.doctor.dto.TrackingPauseDecisionRequest.PauseDecision;
import com.nhom12.nutrition.doctor.dto.TrackingPauseResponse;
import com.nhom12.nutrition.intake.AuditEventRecorder;
import com.nhom12.nutrition.intake.PatientIntakeRepository;
import com.nhom12.nutrition.patient.PatientRepository;
import com.nhom12.nutrition.shared.error.BusinessException;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.test.util.ReflectionTestUtils;

@ExtendWith(MockitoExtension.class)
class TrackingPauseServiceTest {

    @Mock
    private TrackingPauseRepository trackingPauseRepository;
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
    private PatientRepository patientRepository;
    @Mock
    private AppUserRepository appUserRepository;
    @Mock
    private RowLockService rowLockService;
    @Mock
    private AssignmentAccessGuard assignmentAccessGuard;
    @Mock
    private AuditEventRecorder auditEventRecorder;

    private TrackingPauseService pauseService;
    private AssignmentService assignmentService;
    @Mock
    private AlertHandoffService alertHandoff;
    @Mock
    private NotificationOutboxService notificationOutboxService;

    private final UUID patientId = UUID.randomUUID();
    private final UUID doctorId = UUID.randomUUID();
    private final UUID headDoctorId = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        pauseService = new TrackingPauseService(
                trackingPauseRepository,
                assignmentRepository,
                trackingEventRepository,
                patientRepository,
                appUserRepository,
                rowLockService,
                assignmentAccessGuard,
                auditEventRecorder,
                notificationOutboxService
        );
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
    void rejectsInvalidPauseDatesAndPastStartDateForPatient() {
        LocalDate today = LocalDate.now(TrackingPauseService.VN_ZONE);
        CurrentActor patient = new CurrentActor(patientId, Role.PATIENT);

        assertThatThrownBy(() -> pauseService.createPause(
                patient,
                new CreateTrackingPauseRequest(today.plusDays(3), today.plusDays(1), "Đi công tác", null)
        ))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> {
                    BusinessException be = (BusinessException) ex;
                    assertThat(be.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
                    assertThat(be.getCode()).isEqualTo("INVALID_PAUSE_DATES");
                });

        assertThatThrownBy(() -> pauseService.createPause(
                patient,
                new CreateTrackingPauseRequest(today.minusDays(1), today.plusDays(1), "Quá khứ", null)
        ))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> {
                    BusinessException be = (BusinessException) ex;
                    assertThat(be.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
                    assertThat(be.getCode()).isEqualTo("PAUSE_START_IN_PAST");
                });
    }

    @Test
    void approvingPauseMovesAssignmentToPausedAndReleasesSlot() {
        UUID assignmentId = UUID.randomUUID();
        UUID pauseId = UUID.randomUUID();
        LocalDate today = LocalDate.now(TrackingPauseService.VN_ZONE);

        Assignment assignment = new Assignment(patientId, doctorId, headDoctorId, AssignmentStatus.TRACKING, (short) 4, "init");
        ReflectionTestUtils.setField(assignment, "id", assignmentId);

        TrackingPause pending = TrackingPause.requested(
                patientId, assignmentId, today, today.plusDays(3), "Đi công tác", patientId);
        ReflectionTestUtils.setField(pending, "id", pauseId);

        when(trackingPauseRepository.findForUpdate(pauseId)).thenReturn(Optional.of(pending));
        when(assignmentRepository.findById(assignmentId)).thenReturn(Optional.of(assignment));
        when(assignmentRepository.saveAndFlush(any())).thenAnswer(inv -> inv.getArgument(0));
        when(trackingPauseRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        TrackingPauseResponse res = pauseService.decidePause(
                pauseId,
                new CurrentActor(doctorId, Role.DOCTOR),
                new TrackingPauseDecisionRequest(PauseDecision.APPROVED, "Đồng ý tạm dừng")
        );

        assertThat(res.status()).isEqualTo(TrackingPauseStatus.APPROVED);
        assertThat(assignment.getStatus()).isEqualTo(AssignmentStatus.PAUSED);
        assertThat(assignment.getActiveSlot()).isNull();
        verify(assignmentAccessGuard).requireActiveDoctor(doctorId, patientId);
        verify(auditEventRecorder).record(
                eq(doctorId),
                eq("TRACKING_PAUSE_APPROVED"),
                eq("tracking_pause"),
                eq(pauseId),
                eq(patientId),
                eq("Đồng ý tạm dừng"),
                any()
        );
        verify(notificationOutboxService).enqueue(
                patientId, Channel.IN_APP, "PAUSE_APPROVED:" + pauseId, Source.TRACKING_PAUSE, pauseId);
    }

    @Test
    void patientPauseRequestNotifiesAssignedDoctor() {
        UUID assignmentId = UUID.randomUUID();
        UUID pauseId = UUID.randomUUID();
        LocalDate today = LocalDate.now(TrackingPauseService.VN_ZONE);

        Assignment assignment = new Assignment(patientId, doctorId, headDoctorId, AssignmentStatus.TRACKING, (short) 2, "init");
        ReflectionTestUtils.setField(assignment, "id", assignmentId);

        when(assignmentRepository.findByPatientIdAndEndedAtIsNull(patientId)).thenReturn(Optional.of(assignment));
        when(trackingPauseRepository.existsByAssignmentIdAndStatus(assignmentId, TrackingPauseStatus.PENDING)).thenReturn(false);
        when(trackingPauseRepository.existsOverlappingApproved(assignmentId, today.plusDays(1), today.plusDays(3))).thenReturn(false);
        when(trackingPauseRepository.save(any())).thenAnswer(inv -> {
            TrackingPause tp = inv.getArgument(0);
            ReflectionTestUtils.setField(tp, "id", pauseId);
            return tp;
        });

        pauseService.createPause(
                new CurrentActor(patientId, Role.PATIENT),
                new CreateTrackingPauseRequest(today.plusDays(1), today.plusDays(3), "Đi công tác", null)
        );

        verify(notificationOutboxService).enqueue(
                doctorId, Channel.IN_APP, "PAUSE_REQUESTED:" + pauseId, Source.TRACKING_PAUSE, pauseId);
    }

    @Test
    void approvingFuturePauseKeepsTrackingUntilStartDateAndNotifiesPatient() {
        UUID assignmentId = UUID.randomUUID();
        UUID pauseId = UUID.randomUUID();
        LocalDate today = LocalDate.now(TrackingPauseService.VN_ZONE);

        Assignment assignment = new Assignment(patientId, doctorId, headDoctorId, AssignmentStatus.TRACKING, (short) 5, "init");
        ReflectionTestUtils.setField(assignment, "id", assignmentId);

        TrackingPause pending = TrackingPause.requested(
                patientId, assignmentId, today.plusDays(4), today.plusDays(7), "Nghỉ phép", patientId);
        ReflectionTestUtils.setField(pending, "id", pauseId);

        when(trackingPauseRepository.findForUpdate(pauseId)).thenReturn(Optional.of(pending));
        when(assignmentRepository.findById(assignmentId)).thenReturn(Optional.of(assignment));
        when(trackingPauseRepository.existsOverlappingApproved(assignmentId, pending.getStartDate(), pending.getEndDate())).thenReturn(false);
        when(trackingPauseRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        TrackingPauseResponse res = pauseService.decidePause(
                pauseId,
                new CurrentActor(doctorId, Role.DOCTOR),
                new TrackingPauseDecisionRequest(PauseDecision.APPROVED, "Duyệt theo lịch")
        );

        assertThat(res.status()).isEqualTo(TrackingPauseStatus.APPROVED);
        assertThat(assignment.getStatus()).isEqualTo(AssignmentStatus.TRACKING);
        assertThat(assignment.getActiveSlot()).isEqualTo((short) 5);
        verify(notificationOutboxService).enqueue(
                patientId, Channel.IN_APP, "PAUSE_APPROVED:" + pauseId, Source.TRACKING_PAUSE, pauseId);
    }

    @Test
    void rejectingPauseNotifiesPatient() {
        UUID assignmentId = UUID.randomUUID();
        UUID pauseId = UUID.randomUUID();
        LocalDate today = LocalDate.now(TrackingPauseService.VN_ZONE);

        TrackingPause pending = TrackingPause.requested(
                patientId, assignmentId, today, today.plusDays(2), "Xin nghỉ", patientId);
        ReflectionTestUtils.setField(pending, "id", pauseId);

        when(trackingPauseRepository.findForUpdate(pauseId)).thenReturn(Optional.of(pending));
        when(trackingPauseRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        TrackingPauseResponse res = pauseService.decidePause(
                pauseId,
                new CurrentActor(doctorId, Role.DOCTOR),
                new TrackingPauseDecisionRequest(PauseDecision.REJECTED, "Đang cần theo dõi sát")
        );

        assertThat(res.status()).isEqualTo(TrackingPauseStatus.REJECTED);
        verify(notificationOutboxService).enqueue(
                patientId, Channel.IN_APP, "PAUSE_REJECTED:" + pauseId, Source.TRACKING_PAUSE, pauseId);
    }

    @Test
    void emergencyPauseRejectsPastDateClosesPendingAndNotifiesPatient() {
        LocalDate today = LocalDate.now(TrackingPauseService.VN_ZONE);
        CurrentActor doctor = new CurrentActor(doctorId, Role.DOCTOR);

        assertThatThrownBy(() -> pauseService.createPause(
                doctor,
                new CreateTrackingPauseRequest(today.minusDays(1), today.plusDays(1), "Quá khứ", patientId)
        ))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> assertThat(((BusinessException) ex).getCode()).isEqualTo("PAUSE_START_IN_PAST"));

        UUID assignmentId = UUID.randomUUID();
        UUID emergencyId = UUID.randomUUID();
        Assignment assignment = new Assignment(patientId, doctorId, headDoctorId, AssignmentStatus.TRACKING, (short) 3, "init");
        ReflectionTestUtils.setField(assignment, "id", assignmentId);

        TrackingPause pending = TrackingPause.requested(
                patientId, assignmentId, today.plusDays(2), today.plusDays(4), "Đơn cũ", patientId);
        ReflectionTestUtils.setField(pending, "id", UUID.randomUUID());

        when(rowLockService.lockPatient(patientId)).thenReturn(true);
        when(assignmentRepository.findByPatientIdAndEndedAtIsNull(patientId)).thenReturn(Optional.of(assignment));
        when(trackingPauseRepository.existsOverlappingApproved(assignmentId, today, today.plusDays(3))).thenReturn(false);
        when(trackingPauseRepository.findByAssignmentIdAndStatus(assignmentId, TrackingPauseStatus.PENDING))
                .thenReturn(List.of(pending));
        when(assignmentRepository.saveAndFlush(any())).thenAnswer(inv -> inv.getArgument(0));
        when(trackingPauseRepository.save(any())).thenAnswer(inv -> {
            TrackingPause tp = inv.getArgument(0);
            if (tp.getId() == null) ReflectionTestUtils.setField(tp, "id", emergencyId);
            return tp;
        });

        TrackingPauseResponse created = pauseService.createPause(
                doctor,
                new CreateTrackingPauseRequest(today, today.plusDays(3), "Nhập viện", patientId)
        );

        assertThat(created.status()).isEqualTo(TrackingPauseStatus.APPROVED);
        assertThat(pending.getStatus()).isEqualTo(TrackingPauseStatus.REJECTED);
        assertThat(assignment.getStatus()).isEqualTo(AssignmentStatus.PAUSED);
        verify(notificationOutboxService).enqueue(
                patientId, Channel.IN_APP, "PAUSE_APPROVED:" + emergencyId, Source.TRACKING_PAUSE, emergencyId);
    }

    @Test
    void earlyResumeTruncatesActivePauseAndWithdrawsFuturePauseAndNotifies() {
        UUID assignmentId = UUID.randomUUID();
        LocalDate today = LocalDate.now(TrackingPauseService.VN_ZONE);

        Assignment paused = new Assignment(patientId, doctorId, headDoctorId, AssignmentStatus.PAUSED, null, "init");
        ReflectionTestUtils.setField(paused, "id", assignmentId);

        TrackingPause active = TrackingPause.emergencyApproved(
                patientId, assignmentId, today.minusDays(2), today.plusDays(5), "Đang nghỉ", doctorId, java.time.Instant.now());
        TrackingPause future = TrackingPause.emergencyApproved(
                patientId, assignmentId, today.plusDays(10), today.plusDays(12), "Nghỉ sau", doctorId, java.time.Instant.now());

        when(assignmentRepository.findPatientIdByAssignmentId(assignmentId)).thenReturn(Optional.of(patientId));
        when(rowLockService.lockPatient(patientId)).thenReturn(true);
        when(rowLockService.lockActiveClinician(doctorId)).thenReturn(true);
        when(assignmentRepository.findById(assignmentId)).thenReturn(Optional.of(paused));
        when(systemSettingRepository.findById(AssignmentService.MAX_ACTIVE_PATIENTS_KEY)).thenReturn(Optional.empty());
        when(assignmentRepository.findByDoctorIdAndStatusAndEndedAtIsNullOrderByActiveSlotAsc(
                doctorId, AssignmentStatus.TRACKING)).thenReturn(List.of());
        when(assignmentRepository.saveAndFlush(any())).thenAnswer(inv -> inv.getArgument(0));
        when(trackingPauseRepository.findByAssignmentIdAndStatusAndEndDateGreaterThanEqual(
                assignmentId, TrackingPauseStatus.APPROVED, today)).thenReturn(List.of(active, future));
        when(conversationRepository.findByAssignmentId(assignmentId)).thenReturn(Optional.empty());

        assignmentService.resumeAssignment(assignmentId, headDoctorId, Role.HEAD_DOCTOR, "Phục hồi sớm");

        assertThat(active.getEndDate()).isEqualTo(today.minusDays(1));
        assertThat(future.getStatus()).isEqualTo(TrackingPauseStatus.WITHDRAWN);
        verify(notificationOutboxService).enqueue(
                eq(patientId), eq(Channel.IN_APP), contains("ASSIGNMENT_RESUMED:"), eq(Source.TRACKING_PAUSE), eq(assignmentId));
        verify(notificationOutboxService).enqueue(
                eq(doctorId), eq(Channel.IN_APP), contains("ASSIGNMENT_RESUMED:"), eq(Source.TRACKING_PAUSE), eq(assignmentId));
    }

    @Test
    void emergencyPauseBlocksNonAssignedDoctorWith403() {
        LocalDate today = LocalDate.now(TrackingPauseService.VN_ZONE);
        doThrow(new AccessDeniedException("Không phụ trách"))
                .when(assignmentAccessGuard).requireActiveDoctor(doctorId, patientId);

        assertThatThrownBy(() -> pauseService.createPause(
                new CurrentActor(doctorId, Role.DOCTOR),
                new CreateTrackingPauseRequest(today, today.plusDays(2), "Nhập viện", patientId)
        )).isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void resumeMovesToTrackingWhenSlotAvailableAndWaitingCapacityWhenFull30() {
        UUID assignmentId = UUID.randomUUID();
        UUID conversationId = UUID.randomUUID();
        Assignment paused = new Assignment(patientId, doctorId, headDoctorId, AssignmentStatus.PAUSED, null, "init");
        ReflectionTestUtils.setField(paused, "id", assignmentId);

        Conversation conv = new Conversation(assignmentId);
        ReflectionTestUtils.setField(conv, "id", conversationId);

        when(assignmentRepository.findPatientIdByAssignmentId(assignmentId)).thenReturn(Optional.of(patientId));
        when(rowLockService.lockPatient(patientId)).thenReturn(true);
        when(rowLockService.lockActiveClinician(doctorId)).thenReturn(true);
        when(assignmentRepository.findById(assignmentId)).thenReturn(Optional.of(paused));
        when(systemSettingRepository.findById(AssignmentService.MAX_ACTIVE_PATIENTS_KEY))
                .thenReturn(Optional.empty());
        when(assignmentRepository.saveAndFlush(any())).thenAnswer(inv -> inv.getArgument(0));
        when(conversationRepository.findByAssignmentId(assignmentId)).thenReturn(Optional.of(conv));

        // Case 1: Doctor has 1 active slot (#1) -> resumes into slot #2
        Assignment slot1 = new Assignment(UUID.randomUUID(), doctorId, headDoctorId, AssignmentStatus.TRACKING, (short) 1, "x");
        when(assignmentRepository.findByDoctorIdAndStatusAndEndedAtIsNullOrderByActiveSlotAsc(
                doctorId, AssignmentStatus.TRACKING)).thenReturn(List.of(slot1));

        AssignmentResponse resumed = assignmentService.resumeAssignment(
                assignmentId, headDoctorId, Role.HEAD_DOCTOR, "Kết thúc tạm dừng");
        assertThat(resumed.status()).isEqualTo(AssignmentStatus.TRACKING);
        assertThat(resumed.activeSlot()).isEqualTo((short) 2);

        // Case 2: Doctor already has 30/30 -> moves to WAITING_CAPACITY
        paused.setStatus(AssignmentStatus.PAUSED);
        paused.setActiveSlot(null);
        List<Assignment> full30 = new ArrayList<>();
        for (short s = 1; s <= 30; s++) {
            full30.add(new Assignment(UUID.randomUUID(), doctorId, headDoctorId, AssignmentStatus.TRACKING, s, "x"));
        }
        when(assignmentRepository.findByDoctorIdAndStatusAndEndedAtIsNullOrderByActiveSlotAsc(
                doctorId, AssignmentStatus.TRACKING)).thenReturn(full30);

        AssignmentResponse waiting = assignmentService.resumeAssignment(
                assignmentId, headDoctorId, Role.HEAD_DOCTOR, "Phục hồi khi đầy 30");
        assertThat(waiting.status()).isEqualTo(AssignmentStatus.WAITING_CAPACITY);
        assertThat(waiting.activeSlot()).isNull();
    }
}
