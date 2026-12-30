package com.nhom12.nutrition.doctor;

import com.nhom12.nutrition.auth.AppUser;
import com.nhom12.nutrition.auth.AppUserRepository;
import com.nhom12.nutrition.auth.Role;
import com.nhom12.nutrition.communication.NotificationOutboxService;
import com.nhom12.nutrition.communication.NotificationOutboxService.Channel;
import com.nhom12.nutrition.communication.NotificationOutboxService.Source;
import com.nhom12.nutrition.doctor.dto.CreateTrackingPauseRequest;
import com.nhom12.nutrition.doctor.dto.PageResponse;
import com.nhom12.nutrition.doctor.dto.TrackingPauseDecisionRequest;
import com.nhom12.nutrition.doctor.dto.TrackingPauseDecisionRequest.PauseDecision;
import com.nhom12.nutrition.doctor.dto.TrackingPauseResponse;
import com.nhom12.nutrition.intake.AuditEventRecorder;
import com.nhom12.nutrition.patient.Patient;
import com.nhom12.nutrition.patient.PatientRepository;
import com.nhom12.nutrition.shared.error.BusinessException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TrackingPauseService {

    public static final ZoneId VN_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final int MAX_PAGE_SIZE = 100;

    private final TrackingPauseRepository trackingPauseRepository;
    private final AssignmentRepository assignmentRepository;
    private final TrackingEventRepository trackingEventRepository;
    private final PatientRepository patientRepository;
    private final AppUserRepository appUserRepository;
    private final RowLockService rowLockService;
    private final AssignmentAccessGuard assignmentAccessGuard;
    private final AuditEventRecorder auditEventRecorder;
    private final NotificationOutboxService notificationOutboxService;

    public TrackingPauseService(
            TrackingPauseRepository trackingPauseRepository,
            AssignmentRepository assignmentRepository,
            TrackingEventRepository trackingEventRepository,
            PatientRepository patientRepository,
            AppUserRepository appUserRepository,
            RowLockService rowLockService,
            AssignmentAccessGuard assignmentAccessGuard,
            AuditEventRecorder auditEventRecorder,
            NotificationOutboxService notificationOutboxService
    ) {
        this.trackingPauseRepository = trackingPauseRepository;
        this.assignmentRepository = assignmentRepository;
        this.trackingEventRepository = trackingEventRepository;
        this.patientRepository = patientRepository;
        this.appUserRepository = appUserRepository;
        this.rowLockService = rowLockService;
        this.assignmentAccessGuard = assignmentAccessGuard;
        this.auditEventRecorder = auditEventRecorder;
        this.notificationOutboxService = notificationOutboxService;
    }

    @Transactional(readOnly = true)
    public List<TrackingPauseResponse> listMyPauses(UUID patientId) {
        return trackingPauseRepository.findByPatientIdOrderByRequestedAtDesc(patientId).stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<TrackingPauseResponse> listDoctorPauses(UUID doctorId, TrackingPauseStatus status) {
        List<TrackingPause> list = status != null
                ? trackingPauseRepository.findByDoctorIdAndStatusOrderByRequestedAtDesc(doctorId, status)
                : trackingPauseRepository.findByDoctorIdOrderByRequestedAtDesc(doctorId);
        return list.stream().map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public PageResponse<TrackingPauseResponse> listAllPausesForHeadDoctor(
            TrackingPauseStatus status,
            int page,
            int size
    ) {
        int safePage = Math.max(0, page);
        int safeSize = Math.min(MAX_PAGE_SIZE, Math.max(1, size));
        Page<TrackingPause> result = status != null
                ? trackingPauseRepository.findByStatusOrderByRequestedAtDesc(
                        status, PageRequest.of(safePage, safeSize))
                : trackingPauseRepository.findAllByOrderByRequestedAtDesc(
                        PageRequest.of(safePage, safeSize));
        return PageResponse.from(result.map(this::toResponse));
    }

    @Transactional
    public TrackingPauseResponse createPause(CurrentActor actor, CreateTrackingPauseRequest req) {
        if (req.endDate().isBefore(req.startDate())) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "INVALID_PAUSE_DATES",
                    "Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu"
            );
        }
        String trimmedReason = req.reason().trim();

        if (actor.role() == Role.PATIENT) {
            return createPatientPauseRequest(actor.userId(), req.startDate(), req.endDate(), trimmedReason);
        }
        if (actor.role() == Role.DOCTOR || actor.role() == Role.HEAD_DOCTOR) {
            if (req.patientId() == null) {
                throw new BusinessException(
                        HttpStatus.BAD_REQUEST,
                        "PATIENT_ID_REQUIRED",
                        "Vui lòng chọn bệnh nhân để tạm dừng theo dõi"
                );
            }
            return createEmergencyPause(actor, req.patientId(), req.startDate(), req.endDate(), trimmedReason);
        }
        throw new AccessDeniedException("Vai trò không được phép tạo đơn tạm dừng");
    }

    private TrackingPauseResponse createPatientPauseRequest(
            UUID patientId,
            LocalDate startDate,
            LocalDate endDate,
            String reason
    ) {
        LocalDate today = LocalDate.now(VN_ZONE);
        if (startDate.isBefore(today)) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "PAUSE_START_IN_PAST",
                    "Ngày bắt đầu tạm dừng phải từ hôm nay trở đi"
            );
        }
        rowLockService.lockPatient(patientId);
        Assignment assignment = assignmentRepository.findByPatientIdAndEndedAtIsNull(patientId)
                .orElseThrow(() -> new BusinessException(
                        HttpStatus.UNPROCESSABLE_ENTITY,
                        "NO_ACTIVE_ASSIGNMENT",
                        "Bạn chưa có phân công theo dõi hiện hành để tạm dừng"
                ));
        if (assignment.getStatus() != AssignmentStatus.TRACKING) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "ASSIGNMENT_NOT_TRACKING",
                    "Chỉ có thể xin tạm dừng khi phân công đang ở trạng thái TRACKING"
            );
        }
        if (trackingPauseRepository.existsByAssignmentIdAndStatus(
                assignment.getId(), TrackingPauseStatus.PENDING)) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "PENDING_PAUSE_EXISTS",
                    "Bạn đang có một đơn xin tạm dừng chờ duyệt"
            );
        }
        if (trackingPauseRepository.existsOverlappingApproved(assignment.getId(), startDate, endDate)) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "OVERLAPPING_PAUSE_DATES",
                    "Khoảng ngày tạm dừng bị trùng với kỳ tạm dừng đã được duyệt"
            );
        }

        TrackingPause saved = trackingPauseRepository.save(TrackingPause.requested(
                patientId,
                assignment.getId(),
                startDate,
                endDate,
                reason,
                patientId
        ));
        trackingEventRepository.save(TrackingEvent.forPause(
                assignment.getId(),
                TrackingEventType.PAUSE_REQUESTED,
                patientId,
                startDate,
                endDate,
                reason
        ));
        notifyPause(assignment.getDoctorId(), "PAUSE_REQUESTED:" + saved.getId(), saved.getId());
        return toResponse(saved);
    }

    private TrackingPauseResponse createEmergencyPause(
            CurrentActor actor,
            UUID patientId,
            LocalDate startDate,
            LocalDate endDate,
            String reason
    ) {
        LocalDate today = LocalDate.now(VN_ZONE);
        if (startDate.isBefore(today)) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "PAUSE_START_IN_PAST",
                    "Ngày bắt đầu tạm dừng phải từ hôm nay trở đi"
            );
        }
        boolean found = rowLockService.lockPatient(patientId);
        if (actor.role() == Role.DOCTOR) {
            assignmentAccessGuard.requireActiveDoctor(actor.userId(), patientId);
        }
        if (!found) {
            throw new BusinessException(HttpStatus.NOT_FOUND, "PATIENT_NOT_FOUND", "Không tìm thấy hồ sơ bệnh nhân");
        }
        Assignment assignment = assignmentRepository.findByPatientIdAndEndedAtIsNull(patientId)
                .orElseThrow(() -> new BusinessException(
                        HttpStatus.UNPROCESSABLE_ENTITY,
                        "NO_ACTIVE_ASSIGNMENT",
                        "Bệnh nhân chưa có phân công theo dõi hiệu lực"
                ));
        rowLockService.lockClinician(assignment.getDoctorId());

        if (assignment.getStatus() != AssignmentStatus.TRACKING) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "ASSIGNMENT_NOT_TRACKING",
                    "Chỉ có thể tạm dừng khẩn cấp khi ca đang ở trạng thái TRACKING"
            );
        }
        if (trackingPauseRepository.existsOverlappingApproved(assignment.getId(), startDate, endDate)) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "OVERLAPPING_PAUSE_DATES",
                    "Khoảng ngày tạm dừng bị trùng với kỳ tạm dừng đã được duyệt"
            );
        }
        applyPause(assignment, startDate, endDate);

        Instant now = Instant.now();
        List<TrackingPause> pendingPauses = trackingPauseRepository.findByAssignmentIdAndStatus(
                assignment.getId(), TrackingPauseStatus.PENDING);
        for (TrackingPause pending : pendingPauses) {
            pending.setStatus(TrackingPauseStatus.REJECTED);
            pending.setReviewedBy(actor.userId());
            pending.setReviewedAt(now);
            pending.setReviewNote("Đã thay thế bởi quyết định tạm dừng khẩn cấp");
            trackingPauseRepository.save(pending);
        }

        TrackingPause saved = trackingPauseRepository.save(TrackingPause.emergencyApproved(
                patientId,
                assignment.getId(),
                startDate,
                endDate,
                reason,
                actor.userId(),
                now
        ));
        trackingEventRepository.save(TrackingEvent.forPause(
                assignment.getId(),
                TrackingEventType.PAUSE_APPROVED,
                actor.userId(),
                startDate,
                endDate,
                reason
        ));
        auditEventRecorder.record(
                actor.userId(),
                "TRACKING_PAUSE_EMERGENCY",
                "tracking_pause",
                saved.getId(),
                patientId,
                reason,
                Map.of("assignmentId", assignment.getId().toString())
        );
        notifyPause(patientId, "PAUSE_APPROVED:" + saved.getId(), saved.getId());
        if (!actor.userId().equals(assignment.getDoctorId())) {
            notifyPause(assignment.getDoctorId(), "PAUSE_APPROVED:" + saved.getId(), saved.getId());
        }
        return toResponse(saved);
    }

    @Transactional
    public TrackingPauseResponse withdrawPause(UUID pauseId, UUID patientId) {
        TrackingPause pause = trackingPauseRepository.findForUpdate(pauseId)
                .orElseThrow(() -> new BusinessException(
                        HttpStatus.NOT_FOUND,
                        "PAUSE_NOT_FOUND",
                        "Không tìm thấy đơn tạm dừng"
                ));
        if (!pause.getPatientId().equals(patientId)) {
            throw new AccessDeniedException("Bạn không có quyền rút đơn tạm dừng của bệnh nhân khác");
        }
        if (pause.getStatus() != TrackingPauseStatus.PENDING) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "PAUSE_NOT_PENDING",
                    "Chỉ có thể rút đơn đang ở trạng thái chờ duyệt"
            );
        }
        pause.setStatus(TrackingPauseStatus.WITHDRAWN);
        TrackingPause saved = trackingPauseRepository.save(pause);
        assignmentRepository.findById(pause.getAssignmentId())
                .ifPresent(assignment -> notifyPause(
                        assignment.getDoctorId(),
                        "PAUSE_WITHDRAWN:" + saved.getId(),
                        saved.getId()
                ));
        return toResponse(saved);
    }

    @Transactional
    public TrackingPauseResponse decidePause(
            UUID pauseId,
            CurrentActor actor,
            TrackingPauseDecisionRequest req
    ) {
        TrackingPause pause = trackingPauseRepository.findForUpdate(pauseId)
                .orElseThrow(() -> new BusinessException(
                        HttpStatus.NOT_FOUND,
                        "PAUSE_NOT_FOUND",
                        "Không tìm thấy đơn tạm dừng"
                ));
        if (pause.getStatus() != TrackingPauseStatus.PENDING) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "PAUSE_NOT_PENDING",
                    "Đơn tạm dừng này đã được xử lý trước đó"
            );
        }
        rowLockService.lockPatient(pause.getPatientId());
        if (actor.role() == Role.DOCTOR) {
            assignmentAccessGuard.requireActiveDoctor(actor.userId(), pause.getPatientId());
        }
        if (req.decision() == PauseDecision.REJECTED
                && (req.reviewNote() == null || req.reviewNote().isBlank())) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "REVIEW_NOTE_REQUIRED",
                    "Vui lòng nhập lý do khi từ chối đơn tạm dừng"
            );
        }

        if (req.decision() == PauseDecision.APPROVED) {
            Assignment assignment = assignmentRepository.findById(pause.getAssignmentId())
                    .orElseThrow(() -> new BusinessException(
                            HttpStatus.NOT_FOUND,
                            "ASSIGNMENT_NOT_FOUND",
                            "Không tìm thấy phân công liên kết"
                    ));
            rowLockService.lockClinician(assignment.getDoctorId());

            if (assignment.getEndedAt() != null || assignment.getStatus() != AssignmentStatus.TRACKING) {
                throw new BusinessException(
                        HttpStatus.CONFLICT,
                        "ASSIGNMENT_NOT_TRACKING",
                        "Phân công không còn ở trạng thái TRACKING để tạm dừng"
                );
            }
            if (trackingPauseRepository.existsOverlappingApproved(
                    assignment.getId(), pause.getStartDate(), pause.getEndDate())) {
                throw new BusinessException(
                        HttpStatus.CONFLICT,
                        "OVERLAPPING_PAUSE_DATES",
                        "Khoảng ngày tạm dừng bị trùng với kỳ tạm dừng đã được duyệt"
                );
            }
            applyPause(assignment, pause.getStartDate(), pause.getEndDate());

            pause.setStatus(TrackingPauseStatus.APPROVED);
            pause.setReviewedBy(actor.userId());
            pause.setReviewedAt(Instant.now());
            pause.setReviewNote(req.reviewNote());
            TrackingPause saved = trackingPauseRepository.save(pause);

            trackingEventRepository.save(TrackingEvent.forPause(
                    assignment.getId(),
                    TrackingEventType.PAUSE_APPROVED,
                    actor.userId(),
                    pause.getStartDate(),
                    pause.getEndDate(),
                    req.reviewNote()
            ));
            auditEventRecorder.record(
                    actor.userId(),
                    "TRACKING_PAUSE_APPROVED",
                    "tracking_pause",
                    saved.getId(),
                    pause.getPatientId(),
                    req.reviewNote(),
                    Map.of("assignmentId", assignment.getId().toString())
            );
            notifyPause(pause.getPatientId(), "PAUSE_APPROVED:" + saved.getId(), saved.getId());
            if (!actor.userId().equals(assignment.getDoctorId())) {
                notifyPause(assignment.getDoctorId(), "PAUSE_APPROVED:" + saved.getId(), saved.getId());
            }
            return toResponse(saved);
        }

        pause.setStatus(TrackingPauseStatus.REJECTED);
        pause.setReviewedBy(actor.userId());
        pause.setReviewedAt(Instant.now());
        pause.setReviewNote(req.reviewNote());
        TrackingPause saved = trackingPauseRepository.save(pause);

        trackingEventRepository.save(TrackingEvent.forPause(
                pause.getAssignmentId(),
                TrackingEventType.PAUSE_DECLINED,
                actor.userId(),
                pause.getStartDate(),
                pause.getEndDate(),
                req.reviewNote()
        ));
        auditEventRecorder.record(
                actor.userId(),
                "TRACKING_PAUSE_REJECTED",
                "tracking_pause",
                saved.getId(),
                pause.getPatientId(),
                req.reviewNote(),
                Map.of("assignmentId", pause.getAssignmentId().toString())
        );
        notifyPause(pause.getPatientId(), "PAUSE_REJECTED:" + saved.getId(), saved.getId());
        if (actor.role() == Role.HEAD_DOCTOR) {
            assignmentRepository.findById(pause.getAssignmentId())
                    .filter(assignment -> !actor.userId().equals(assignment.getDoctorId()))
                    .ifPresent(assignment -> notifyPause(
                            assignment.getDoctorId(),
                            "PAUSE_REJECTED:" + saved.getId(),
                            saved.getId()
                    ));
        }
        return toResponse(saved);
    }

    @Transactional
    public void activateDuePause(UUID patientId) {
        rowLockService.lockPatient(patientId);
        LocalDate today = LocalDate.now(VN_ZONE);
        if (trackingPauseRepository.duePatients(today, patientId).isEmpty()) return;
        List<TrackingPause> duePauses = trackingPauseRepository.findDueApprovedPausesForTrackingAssignments(today)
                .stream()
                .filter(p -> patientId.equals(p.getPatientId()))
                .toList();
        assignmentRepository.findByPatientIdAndEndedAtIsNull(patientId).ifPresent(assignment -> {
            rowLockService.lockClinician(assignment.getDoctorId());
            if (assignment.getStatus() != AssignmentStatus.TRACKING) return;
            applyPause(assignment, today, today);
            if (!duePauses.isEmpty()) {
                for (TrackingPause pause : duePauses) {
                    trackingEventRepository.save(TrackingEvent.forPause(
                            assignment.getId(),
                            TrackingEventType.PAUSE_APPROVED,
                            null,
                            pause.getStartDate(),
                            pause.getEndDate(),
                            "Tự động kích hoạt kỳ tạm dừng theo lịch đã duyệt"
                    ));
                    String eventKey = "PAUSE_STARTED:" + pause.getId();
                    notifyPause(pause.getPatientId(), eventKey, pause.getId());
                    notifyPause(assignment.getDoctorId(), eventKey, pause.getId());
                }
            }
        });
    }

    private void applyPause(Assignment assignment, LocalDate start, LocalDate end) {
        LocalDate today = LocalDate.now(VN_ZONE);
        if (end.isBefore(today)) {
            throw new BusinessException(HttpStatus.CONFLICT, "PAUSE_EXPIRED", "Khoảng tạm dừng đã kết thúc");
        }
        if (!start.isAfter(today)) {
            assignment.setStatus(AssignmentStatus.PAUSED);
            assignment.setActiveSlot(null);
            assignmentRepository.saveAndFlush(assignment);
        }
    }

    private void notifyPause(UUID recipientId, String eventKey, UUID sourceId) {
        if (recipientId != null && sourceId != null) {
            notificationOutboxService.enqueue(recipientId, Channel.IN_APP, eventKey, Source.TRACKING_PAUSE, sourceId);
        }
    }

    private TrackingPauseResponse toResponse(TrackingPause pause) {
        String patientName = appUserRepository.findById(pause.getPatientId())
                .map(AppUser::getFullName)
                .orElse(null);
        Long patientCode = patientRepository.findById(pause.getPatientId())
                .map(Patient::getPatientCode)
                .orElse(null);
        Assignment assignment = assignmentRepository.findById(pause.getAssignmentId()).orElse(null);
        UUID doctorId = assignment != null ? assignment.getDoctorId() : null;
        String doctorName = doctorId == null
                ? null
                : appUserRepository.findById(doctorId).map(AppUser::getFullName).orElse(null);

        return new TrackingPauseResponse(
                pause.getId(),
                pause.getPatientId(),
                patientCode,
                patientName,
                pause.getAssignmentId(),
                doctorId,
                doctorName,
                pause.getStartDate(),
                pause.getEndDate(),
                pause.getReason(),
                pause.getRequestedBy(),
                pause.getRequestedAt(),
                pause.getStatus(),
                pause.getReviewedBy(),
                pause.getReviewedAt(),
                pause.getReviewNote()
        );
    }
}
