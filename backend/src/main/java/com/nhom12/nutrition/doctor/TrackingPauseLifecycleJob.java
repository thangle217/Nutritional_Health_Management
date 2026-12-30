package com.nhom12.nutrition.doctor;

import com.nhom12.nutrition.communication.NotificationOutboxService;
import com.nhom12.nutrition.communication.NotificationOutboxService.Channel;
import com.nhom12.nutrition.communication.NotificationOutboxService.Source;
import java.time.LocalDate;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TrackingPauseLifecycleJob {

    private final TrackingPauseRepository trackingPauseRepository;
    private final AssignmentRepository assignmentRepository;
    private final TrackingEventRepository trackingEventRepository;
    private final RowLockService rowLockService;
    private final AssignmentService assignmentService;
    private final NotificationOutboxService notificationOutboxService;

    public TrackingPauseLifecycleJob(
            TrackingPauseRepository trackingPauseRepository,
            AssignmentRepository assignmentRepository,
            TrackingEventRepository trackingEventRepository,
            RowLockService rowLockService,
            AssignmentService assignmentService,
            NotificationOutboxService notificationOutboxService
    ) {
        this.trackingPauseRepository = trackingPauseRepository;
        this.assignmentRepository = assignmentRepository;
        this.trackingEventRepository = trackingEventRepository;
        this.rowLockService = rowLockService;
        this.assignmentService = assignmentService;
        this.notificationOutboxService = notificationOutboxService;
    }

    public void scheduledTransitionSweep() {
        processScheduledTransitions(LocalDate.now(TrackingPauseService.VN_ZONE));
    }

    @Transactional
    public TransitionSummary processScheduledTransitions(LocalDate todayVn) {
        int activated = 0;

        List<TrackingPause> duePauses = trackingPauseRepository.findDueApprovedPausesForTrackingAssignments(todayVn);
        for (TrackingPause pause : duePauses) {
            rowLockService.lockPatient(pause.getPatientId());
            Assignment assignment = assignmentRepository.findById(pause.getAssignmentId()).orElse(null);
            if (assignment == null || assignment.getEndedAt() != null
                    || assignment.getStatus() != AssignmentStatus.TRACKING) {
                continue;
            }
            rowLockService.lockClinician(assignment.getDoctorId());
            assignment.setStatus(AssignmentStatus.PAUSED);
            assignment.setActiveSlot(null);
            assignmentRepository.saveAndFlush(assignment);

            trackingEventRepository.save(TrackingEvent.forPause(
                    assignment.getId(),
                    TrackingEventType.PAUSE_APPROVED,
                    null,
                    pause.getStartDate(),
                    pause.getEndDate(),
                    "Tự động kích hoạt kỳ tạm dừng theo lịch đã duyệt"
            ));
            String eventKey = "PAUSE_STARTED:" + pause.getId();
            notificationOutboxService.enqueue(
                    pause.getPatientId(), Channel.IN_APP, eventKey, Source.TRACKING_PAUSE, pause.getId());
            notificationOutboxService.enqueue(
                    assignment.getDoctorId(), Channel.IN_APP, eventKey, Source.TRACKING_PAUSE, pause.getId());
            activated++;
        }

        int resumed = resumeExpiredPauses(todayVn);

        return new TransitionSummary(activated, resumed);
    }

    @Transactional
    public int resumeExpiredPauses(LocalDate todayVn) {
        int resumed = 0;
        List<Assignment> pausedAssignments = assignmentRepository.findByStatusAndEndedAtIsNull(AssignmentStatus.PAUSED);
        for (Assignment assignment : pausedAssignments) {
            if (trackingPauseRepository.existsApprovedCoveringDate(assignment.getId(), todayVn)) {
                continue;
            }
            boolean hasExpiredApprovedPause = trackingPauseRepository
                    .findByAssignmentIdAndStatus(assignment.getId(), TrackingPauseStatus.APPROVED)
                    .stream()
                    .anyMatch(tp -> tp.getEndDate().isBefore(todayVn));
            if (hasExpiredApprovedPause) {
                assignmentService.resumeAssignmentSystem(
                        assignment.getId(),
                        "Tự động phục hồi sau khi hết kỳ tạm dừng"
                );
                resumed++;
            }
        }
        return resumed;
    }

    public record TransitionSummary(int activated, int resumed) {
    }
}
