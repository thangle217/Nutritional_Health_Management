package com.nhom12.nutrition.doctor;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.nhom12.nutrition.communication.NotificationOutboxService;
import com.nhom12.nutrition.communication.NotificationOutboxService.Channel;
import com.nhom12.nutrition.communication.NotificationOutboxService.Source;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

@ExtendWith(MockitoExtension.class)
class TrackingPauseLifecycleJobTest {

    @Mock
    private TrackingPauseRepository trackingPauseRepository;
    @Mock
    private AssignmentRepository assignmentRepository;
    @Mock
    private TrackingEventRepository trackingEventRepository;
    @Mock
    private RowLockService rowLockService;
    @Mock
    private AssignmentService assignmentService;
    @Mock
    private NotificationOutboxService notificationOutboxService;

    @Test
    void activatesDueFuturePauseAndAutoResumesExpiredPause() {
        TrackingPauseLifecycleJob job = new TrackingPauseLifecycleJob(
                trackingPauseRepository,
                assignmentRepository,
                trackingEventRepository,
                rowLockService,
                assignmentService,
                notificationOutboxService
        );

        LocalDate today = LocalDate.of(2026, 12, 30);
        UUID patient1 = UUID.randomUUID();
        UUID doctor1 = UUID.randomUUID();
        UUID assignment1Id = UUID.randomUUID();
        UUID pause1Id = UUID.randomUUID();

        Assignment trackingAssignment = new Assignment(
                patient1, doctor1, doctor1, AssignmentStatus.TRACKING, (short) 3, "init");
        ReflectionTestUtils.setField(trackingAssignment, "id", assignment1Id);

        TrackingPause duePause = TrackingPause.emergencyApproved(
                patient1, assignment1Id, today, today.plusDays(2), "Nghỉ", doctor1, Instant.now());
        ReflectionTestUtils.setField(duePause, "id", pause1Id);

        UUID patient2 = UUID.randomUUID();
        UUID doctor2 = UUID.randomUUID();
        UUID assignment2Id = UUID.randomUUID();
        Assignment expiredPausedAssignment = new Assignment(
                patient2, doctor2, doctor2, AssignmentStatus.PAUSED, null, "init");
        ReflectionTestUtils.setField(expiredPausedAssignment, "id", assignment2Id);

        TrackingPause expiredPause = TrackingPause.emergencyApproved(
                patient2, assignment2Id, today.minusDays(5), today.minusDays(1), "Đã hết hạn", doctor2, Instant.now());

        when(trackingPauseRepository.findDueApprovedPausesForTrackingAssignments(today))
                .thenReturn(List.of(duePause));
        when(assignmentRepository.findById(assignment1Id)).thenReturn(Optional.of(trackingAssignment));
        when(assignmentRepository.saveAndFlush(any())).thenAnswer(inv -> inv.getArgument(0));

        when(assignmentRepository.findByStatusAndEndedAtIsNull(AssignmentStatus.PAUSED))
                .thenReturn(List.of(expiredPausedAssignment));
        when(trackingPauseRepository.existsApprovedCoveringDate(assignment2Id, today)).thenReturn(false);
        when(trackingPauseRepository.findByAssignmentIdAndStatus(assignment2Id, TrackingPauseStatus.APPROVED))
                .thenReturn(List.of(expiredPause));

        TrackingPauseLifecycleJob.TransitionSummary summary = job.processScheduledTransitions(today);

        assertThat(summary.activated()).isEqualTo(1);
        assertThat(summary.resumed()).isEqualTo(1);
        assertThat(trackingAssignment.getStatus()).isEqualTo(AssignmentStatus.PAUSED);
        assertThat(trackingAssignment.getActiveSlot()).isNull();
        verify(notificationOutboxService).enqueue(
                patient1, Channel.IN_APP, "PAUSE_STARTED:" + pause1Id, Source.TRACKING_PAUSE, pause1Id);
        verify(notificationOutboxService).enqueue(
                doctor1, Channel.IN_APP, "PAUSE_STARTED:" + pause1Id, Source.TRACKING_PAUSE, pause1Id);
        verify(assignmentService).resumeAssignmentSystem(
                assignment2Id, "Tự động phục hồi sau khi hết kỳ tạm dừng");
    }
}
