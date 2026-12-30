package com.nhom12.nutrition.doctor;

import com.fasterxml.jackson.databind.JsonNode;
import com.nhom12.nutrition.audit.SystemSetting;
import com.nhom12.nutrition.audit.SystemSettingRepository;
import com.nhom12.nutrition.auth.Role;
import com.nhom12.nutrition.communication.Conversation;
import com.nhom12.nutrition.communication.ConversationRepository;
import com.nhom12.nutrition.communication.NotificationOutboxService;
import com.nhom12.nutrition.communication.NotificationOutboxService.Channel;
import com.nhom12.nutrition.communication.NotificationOutboxService.Source;
import com.nhom12.nutrition.doctor.AssignmentRepository.DoctorLoadProjection;
import com.nhom12.nutrition.doctor.dto.ActiveAssignmentItemResponse;
import com.nhom12.nutrition.doctor.dto.AssignDoctorRequest;
import com.nhom12.nutrition.doctor.dto.AssignmentCandidateResponse;
import com.nhom12.nutrition.doctor.dto.AssignmentResponse;
import com.nhom12.nutrition.doctor.dto.DoctorDashboardResponse;
import com.nhom12.nutrition.doctor.dto.DoctorLoadResponse;
import com.nhom12.nutrition.doctor.dto.DoctorPatientSummaryResponse;
import com.nhom12.nutrition.doctor.dto.PageResponse;
import com.nhom12.nutrition.intake.AuditEventRecorder;
import com.nhom12.nutrition.intake.PatientIntakeRepository;
import com.nhom12.nutrition.patient.IntakeStatus;
import com.nhom12.nutrition.shared.error.BusinessException;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AssignmentService {

    public static final String MAX_ACTIVE_PATIENTS_KEY = "assignment.max_active_patients";
    public static final int DEFAULT_MAX_SLOTS = 30;
    private static final int MAX_PAGE_SIZE = 100;

    private final AssignmentRepository assignmentRepository;
    private final ClinicianRepository clinicianRepository;
    private final TrackingEventRepository trackingEventRepository;
    private final PatientIntakeRepository patientIntakeRepository;
    private final ConversationRepository conversationRepository;
    private final SystemSettingRepository systemSettingRepository;
    private final RowLockService rowLockService;
    private final AuditEventRecorder auditEventRecorder;
    private final AlertHandoffService alertHandoff;
    private final TrackingPauseRepository trackingPauseRepository;
    private final NotificationOutboxService notificationOutboxService;

    public AssignmentService(
            AssignmentRepository assignmentRepository,
            ClinicianRepository clinicianRepository,
            TrackingEventRepository trackingEventRepository,
            PatientIntakeRepository patientIntakeRepository,
            ConversationRepository conversationRepository,
            SystemSettingRepository systemSettingRepository,
            RowLockService rowLockService,
            AuditEventRecorder auditEventRecorder,
            AlertHandoffService alertHandoff,
            TrackingPauseRepository trackingPauseRepository,
            NotificationOutboxService notificationOutboxService
    ) {
        this.assignmentRepository = assignmentRepository;
        this.clinicianRepository = clinicianRepository;
        this.trackingEventRepository = trackingEventRepository;
        this.patientIntakeRepository = patientIntakeRepository;
        this.conversationRepository = conversationRepository;
        this.systemSettingRepository = systemSettingRepository;
        this.rowLockService = rowLockService;
        this.auditEventRecorder = auditEventRecorder;
        this.alertHandoff = alertHandoff;
        this.trackingPauseRepository = trackingPauseRepository;
        this.notificationOutboxService = notificationOutboxService;
    }

    @Transactional(readOnly = true)
    public List<DoctorLoadResponse> getDoctorsLoad() {
        int maxSlots = resolveMaxSlots();
        return assignmentRepository.findAllDoctorTrackingLoads().stream()
                .map(row -> new DoctorLoadResponse(
                        row.getDoctorId(),
                        row.getFullName(),
                        row.getRole(),
                        row.getSpecialty(),
                        row.getWorkContact(),
                        row.getTrackingCount(),
                        maxSlots,
                        row.getOtherAssignedCount(),
                        row.getTrackingCount() + "/" + maxSlots
                ))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<AssignmentCandidateResponse> getAssignmentCandidates() {
        return assignmentRepository.findVerifiedUnassignedCandidates().stream()
                .map(row -> new AssignmentCandidateResponse(
                        row.getPatientId(),
                        row.getPatientCode(),
                        row.getFullName(),
                        row.getIntakeId(),
                        row.getVerifiedAt(),
                        row.getRequestedDoctorId(),
                        row.getRequestedDoctorName()
                ))
                .sorted(Comparator.comparing(
                        AssignmentCandidateResponse::verifiedAt,
                        Comparator.nullsLast(Comparator.reverseOrder())
                ))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ActiveAssignmentItemResponse> getActiveAssignments(UUID doctorId) {
        if (doctorId == null) {
            return assignmentRepository.findAllActiveAssignmentsForHeadDoctor();
        }
        return assignmentRepository.findActiveAssignmentsByDoctorForHeadDoctor(doctorId);
    }

    @Transactional(readOnly = true)
    public PageResponse<DoctorPatientSummaryResponse> getMyPatients(UUID doctorId, int page, int size) {
        int safePage = Math.max(0, page);
        int safeSize = Math.min(MAX_PAGE_SIZE, Math.max(1, size));
        return PageResponse.from(
                assignmentRepository.findActivePatientSummaries(doctorId, PageRequest.of(safePage, safeSize))
        );
    }

    @Transactional(readOnly = true)
    public DoctorDashboardResponse getMyDashboard(UUID doctorId) {
        int maxSlots = resolveMaxSlots();
        DoctorLoadProjection load = assignmentRepository.findDoctorTrackingLoadByDoctorId(doctorId)
                .orElseThrow(() -> new BusinessException(
                        HttpStatus.NOT_FOUND,
                        "DOCTOR_NOT_FOUND",
                        "Không tìm thấy hồ sơ bác sĩ"
                ));
        return new DoctorDashboardResponse(
                load.getDoctorId(),
                load.getTrackingCount(),
                maxSlots,
                load.getOtherAssignedCount(),
                load.getTrackingCount() + "/" + maxSlots
        );
    }

    /**
     * Phân công mới hoặc điều chuyển bệnh nhân sang bác sĩ mới với khóa hàng theo thứ tự cố định
     * {@code patient -> clinician} nhằm đảm bảo giới hạn tối đa 30 suất {@code TRACKING} (BR-01).
     */
    @Transactional
    public AssignmentResponse assignOrTransfer(AssignDoctorRequest req, UUID actorId) {
        // Luôn khóa patient trước clinician để chống deadlock khi có 2 luồng điều chuyển chéo.
        if (!rowLockService.lockPatient(req.patientId())) {
            throw new BusinessException(HttpStatus.NOT_FOUND, "PATIENT_NOT_FOUND", "Không tìm thấy hồ sơ bệnh nhân");
        }
        if (!rowLockService.lockActiveClinician(req.doctorId())) {
            throw new BusinessException(HttpStatus.NOT_FOUND, "DOCTOR_NOT_FOUND", "Không tìm thấy bác sĩ đang hoạt động");
        }

        Optional<Assignment> currentOpt = assignmentRepository.findByPatientIdAndEndedAtIsNull(req.patientId());
        boolean transferred = false;

        if (currentOpt.isEmpty()) {
            boolean hasVerifiedIntake = patientIntakeRepository.existsByPatientIdAndStatus(
                    req.patientId(),
                    IntakeStatus.VERIFIED
            );
            if (!hasVerifiedIntake) {
                throw new BusinessException(
                        HttpStatus.UNPROCESSABLE_ENTITY,
                        "INTAKE_NOT_VERIFIED",
                        "Bệnh nhân chưa có hồ sơ tiếp nhận được duyệt"
                );
            }
        } else {
            Assignment current = currentOpt.get();
            if (current.getDoctorId().equals(req.doctorId())) {
                if (current.getStatus() == AssignmentStatus.TRACKING) {
                    throw new BusinessException(
                            HttpStatus.CONFLICT,
                            "ALREADY_ASSIGNED_TO_DOCTOR",
                            "Bệnh nhân đang được bác sĩ này theo dõi"
                    );
                }
                throw new BusinessException(
                        HttpStatus.CONFLICT,
                        "SAME_DOCTOR_INACTIVE_ASSIGNMENT",
                        "Bệnh nhân đang có phân công tạm dừng với bác sĩ này; sử dụng luồng phục hồi ở Phase B"
                );
            }

            transferred = true;
            current.setStatus(AssignmentStatus.ENDED);
            current.setEndedAt(Instant.now());
            current.setActiveSlot(null);
            assignmentRepository.saveAndFlush(current);
            closePausesOnTransfer(current.getId(), actorId);

            trackingEventRepository.save(TrackingEvent.of(
                    current.getId(),
                    TrackingEventType.ENDED,
                    actorId,
                    req.reason()
            ));
        }

        int maxSlots = resolveMaxSlots();
        List<Assignment> activeAssignments = assignmentRepository
                .findByDoctorIdAndStatusAndEndedAtIsNullOrderByActiveSlotAsc(
                        req.doctorId(),
                        AssignmentStatus.TRACKING
                );
        if (activeAssignments.size() >= maxSlots) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "DOCTOR_CAPACITY_FULL",
                    "Bác sĩ đã đủ " + maxSlots + "/" + maxSlots + " ca theo dõi"
            );
        }

        short freeSlot = findSmallestFreeSlot(activeAssignments, maxSlots);

        Assignment created = new Assignment(
                req.patientId(),
                req.doctorId(),
                actorId,
                AssignmentStatus.TRACKING,
                freeSlot,
                req.reason()
        );
        try {
            created = assignmentRepository.saveAndFlush(created);
        } catch (DataIntegrityViolationException ex) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "ASSIGNMENT_CONFLICT",
                    "Không thể phân công do xung đột suất theo dõi hoặc dữ liệu đồng thời"
            );
        }

        Conversation conversation = conversationRepository.save(new Conversation(created.getId()));
        if (transferred) {
            alertHandoff.transfer(currentOpt.orElseThrow(), created, actorId);
        }

        TrackingEventType eventType = transferred ? TrackingEventType.TRANSFERRED : TrackingEventType.ASSIGNED;
        trackingEventRepository.save(TrackingEvent.of(created.getId(), eventType, actorId, req.reason()));

        String auditAction = transferred ? "ASSIGNMENT_TRANSFERRED" : "ASSIGNMENT_CREATED";
        auditEventRecorder.record(
                actorId,
                auditAction,
                "assignment",
                created.getId(),
                req.patientId(),
                req.reason(),
                Map.of(
                        "doctorId", req.doctorId().toString(),
                        "activeSlot", freeSlot,
                        "transferred", transferred
                )
        );
        String eventKey = (transferred ? "ASSIGNMENT_TRANSFERRED:" : "ASSIGNMENT_CREATED:") + created.getId();
        notificationOutboxService.enqueue(req.patientId(), Channel.IN_APP, eventKey, Source.WORKFLOW, created.getId());
        if (!req.doctorId().equals(actorId)) {
            notificationOutboxService.enqueue(req.doctorId(), Channel.IN_APP, eventKey, Source.WORKFLOW, created.getId());
        }
        if (transferred) {
            UUID previousDoctorId = currentOpt.orElseThrow().getDoctorId();
            if (!previousDoctorId.equals(actorId)) {
                notificationOutboxService.enqueue(previousDoctorId, Channel.IN_APP, eventKey, Source.WORKFLOW, created.getId());
            }
        }

        return new AssignmentResponse(
                created.getId(),
                created.getPatientId(),
                created.getDoctorId(),
                created.getAssignedBy(),
                created.getStatus(),
                created.getActiveSlot(),
                created.getReason(),
                created.getStartedAt(),
                created.getEndedAt(),
                conversation.getId(),
                transferred
        );
    }

    /**
     * Phục hồi phân công từ trạng thái {@code PAUSED}, {@code AUTO_SUSPENDED} hoặc
     * {@code WAITING_CAPACITY}. Nếu bác sĩ phụ trách đã đủ 30/30 ca {@code TRACKING}, phân công
     * chuyển sang {@code WAITING_CAPACITY} với {@code active_slot = NULL}.
     */
    @Transactional
    public AssignmentResponse resumeAssignmentSystem(UUID assignmentId, String reason) {
        return resumeAssignmentInternal(assignmentId, null, null, reason, true);
    }

    @Transactional
    public AssignmentResponse resumeAssignment(
            UUID assignmentId,
            UUID actorId,
            Role actorRole,
            String reason
    ) {
        return resumeAssignmentInternal(assignmentId, actorId, actorRole, reason, false);
    }

    private AssignmentResponse resumeAssignmentInternal(
            UUID assignmentId,
            UUID actorId,
            Role actorRole,
            String reason,
            boolean systemActor
    ) {
        Assignment assignment = assignmentRepository.findPatientIdByAssignmentId(assignmentId)
                .filter(rowLockService::lockPatient)
                .flatMap(patientId -> assignmentRepository.findById(assignmentId))
                .orElseThrow(() -> new BusinessException(
                        HttpStatus.NOT_FOUND,
                        "ASSIGNMENT_NOT_FOUND",
                        "Không tìm thấy phân công theo dõi"
                ));
        if (assignment.getEndedAt() != null || assignment.getStatus() == AssignmentStatus.ENDED) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "ASSIGNMENT_ENDED",
                    "Phân công này đã kết thúc, không thể phục hồi"
            );
        }
        if (!systemActor && actorRole != Role.HEAD_DOCTOR && !assignment.getDoctorId().equals(actorId)) {
            throw new AccessDeniedException("Bạn không có quyền phục hồi ca của bác sĩ khác");
        }
        if (assignment.getStatus() != AssignmentStatus.PAUSED
                && assignment.getStatus() != AssignmentStatus.AUTO_SUSPENDED
                && assignment.getStatus() != AssignmentStatus.WAITING_CAPACITY) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "ASSIGNMENT_NOT_RESUMABLE",
                    "Chỉ có thể phục hồi phân công đang tạm dừng hoặc chờ suất"
            );
        }

        boolean wasPaused = assignment.getStatus() == AssignmentStatus.PAUSED;
        if (!rowLockService.lockActiveClinician(assignment.getDoctorId())) {
            throw new BusinessException(HttpStatus.CONFLICT, "DOCTOR_UNAVAILABLE", "Bác sĩ không còn hoạt động");
        }

        int maxSlots = resolveMaxSlots();
        List<Assignment> activeAssignments = assignmentRepository
                .findByDoctorIdAndStatusAndEndedAtIsNullOrderByActiveSlotAsc(
                        assignment.getDoctorId(),
                        AssignmentStatus.TRACKING
                );

        TrackingEvent savedEvent;
        String eventPrefix;
        if (activeAssignments.size() < maxSlots) {
            short freeSlot = findSmallestFreeSlot(activeAssignments, maxSlots);
            assignment.setStatus(AssignmentStatus.TRACKING);
            assignment.setActiveSlot(freeSlot);
            try {
                assignment = assignmentRepository.saveAndFlush(assignment);
            } catch (DataIntegrityViolationException ex) {
                throw new BusinessException(
                        HttpStatus.CONFLICT,
                        "ASSIGNMENT_CONFLICT",
                        "Không thể phục hồi do xung đột suất theo dõi đồng thời"
                );
            }

            savedEvent = trackingEventRepository.save(TrackingEvent.of(
                    assignment.getId(),
                    TrackingEventType.RESUMED,
                    actorId,
                    reason
            ));
            auditEventRecorder.record(
                    actorId,
                    "ASSIGNMENT_RESUMED",
                    "assignment",
                    assignment.getId(),
                    assignment.getPatientId(),
                    reason,
                    Map.of(
                            "doctorId", assignment.getDoctorId().toString(),
                            "activeSlot", freeSlot
                    )
            );
            eventPrefix = "ASSIGNMENT_RESUMED:";
        } else {
            assignment.setStatus(AssignmentStatus.WAITING_CAPACITY);
            assignment.setActiveSlot(null);
            assignment = assignmentRepository.saveAndFlush(assignment);

            savedEvent = trackingEventRepository.save(TrackingEvent.of(
                    assignment.getId(),
                    TrackingEventType.WAITING_CAPACITY,
                    actorId,
                    reason
            ));
            auditEventRecorder.record(
                    actorId,
                    "ASSIGNMENT_WAITING_CAPACITY",
                    "assignment",
                    assignment.getId(),
                    assignment.getPatientId(),
                    reason,
                    Map.of("doctorId", assignment.getDoctorId().toString())
            );
            eventPrefix = "ASSIGNMENT_WAITING_CAPACITY:";
        }

        if (wasPaused && !systemActor) {
            truncateOverlappingApprovedPauses(assignment.getId());
        }

        UUID eventId = savedEvent != null && savedEvent.getId() != null ? savedEvent.getId() : UUID.randomUUID();
        String eventKey = eventPrefix + assignment.getId() + ":" + eventId;
        notificationOutboxService.enqueue(
                assignment.getPatientId(), Channel.IN_APP, eventKey, Source.TRACKING_PAUSE, assignment.getId());
        if (actorId == null || !actorId.equals(assignment.getDoctorId())) {
            notificationOutboxService.enqueue(
                    assignment.getDoctorId(), Channel.IN_APP, eventKey, Source.TRACKING_PAUSE, assignment.getId());
        }

        UUID conversationId = conversationRepository.findByAssignmentId(assignment.getId())
                .map(Conversation::getId)
                .orElse(null);

        return new AssignmentResponse(
                assignment.getId(),
                assignment.getPatientId(),
                assignment.getDoctorId(),
                assignment.getAssignedBy(),
                assignment.getStatus(),
                assignment.getActiveSlot(),
                assignment.getReason(),
                assignment.getStartedAt(),
                assignment.getEndedAt(),
                conversationId,
                false
        );
    }

    private void closePausesOnTransfer(UUID assignmentId, UUID actorId) {
        Instant now = Instant.now();
        List<TrackingPause> pendingPauses = trackingPauseRepository.findByAssignmentIdAndStatus(
                assignmentId, TrackingPauseStatus.PENDING);
        for (TrackingPause pending : pendingPauses) {
            pending.setStatus(TrackingPauseStatus.REJECTED);
            pending.setReviewedBy(actorId);
            pending.setReviewedAt(now);
            pending.setReviewNote("Đơn tạm dừng được đóng tự động do điều chuyển bác sĩ");
            trackingPauseRepository.save(pending);
        }

        LocalDate today = LocalDate.now(TrackingPauseService.VN_ZONE);
        List<TrackingPause> approvedPauses = trackingPauseRepository
                .findByAssignmentIdAndStatusAndEndDateGreaterThanEqual(
                        assignmentId, TrackingPauseStatus.APPROVED, today);
        for (TrackingPause tp : approvedPauses) {
            if (tp.getStartDate().isBefore(today)) {
                tp.setEndDate(today.minusDays(1));
            } else {
                tp.setStatus(TrackingPauseStatus.WITHDRAWN);
                tp.setReviewNote("Kỳ tạm dừng được đóng do điều chuyển bác sĩ — vui lòng tạo lại nếu cần");
            }
            trackingPauseRepository.save(tp);
        }
    }

    private void truncateOverlappingApprovedPauses(UUID assignmentId) {
        LocalDate today = LocalDate.now(TrackingPauseService.VN_ZONE);
        List<TrackingPause> activeOrFuture = trackingPauseRepository
                .findByAssignmentIdAndStatusAndEndDateGreaterThanEqual(
                        assignmentId, TrackingPauseStatus.APPROVED, today);
        for (TrackingPause tp : activeOrFuture) {
            if (tp.getStartDate().isBefore(today)) {
                tp.setEndDate(today.minusDays(1));
            } else {
                tp.setStatus(TrackingPauseStatus.WITHDRAWN);
                tp.setReviewNote("Đã kết thúc sớm do phục hồi theo dõi");
            }
            trackingPauseRepository.save(tp);
        }
    }

    private short findSmallestFreeSlot(List<Assignment> activeAssignments, int maxSlots) {
        Set<Short> occupied = new HashSet<>(activeAssignments.size());
        for (Assignment a : activeAssignments) {
            if (a.getActiveSlot() != null) {
                occupied.add(a.getActiveSlot());
            }
        }
        for (short slot = 1; slot <= maxSlots; slot++) {
            if (!occupied.contains(slot)) {
                return slot;
            }
        }
        throw new BusinessException(
                HttpStatus.CONFLICT,
                "DOCTOR_CAPACITY_FULL",
                "Bác sĩ đã đủ " + maxSlots + "/" + maxSlots + " ca theo dõi"
        );
    }

    private int resolveMaxSlots() {
        return systemSettingRepository.findById(MAX_ACTIVE_PATIENTS_KEY)
                .map(SystemSetting::getValueJson)
                .filter(JsonNode::canConvertToInt)
                .map(node -> Math.max(1, Math.min(DEFAULT_MAX_SLOTS, node.asInt(DEFAULT_MAX_SLOTS))))
                .orElse(DEFAULT_MAX_SLOTS);
    }
}
