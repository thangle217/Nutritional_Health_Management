package com.nhom12.nutrition.communication;

import com.nhom12.nutrition.auth.AppUser;
import com.nhom12.nutrition.auth.AppUserRepository;
import com.nhom12.nutrition.auth.Role;
import com.nhom12.nutrition.auth.UserStatus;
import com.nhom12.nutrition.communication.NotificationOutboxService.Channel;
import com.nhom12.nutrition.communication.NotificationOutboxService.Source;
import com.nhom12.nutrition.communication.dto.AppointmentResponse;
import com.nhom12.nutrition.communication.dto.CreateAppointmentRequest;
import com.nhom12.nutrition.communication.dto.ManageAppointmentRequest;
import com.nhom12.nutrition.communication.dto.ManageAppointmentRequest.AppointmentAction;
import com.nhom12.nutrition.communication.dto.SpecialistDirectoryItemResponse;
import com.nhom12.nutrition.doctor.Assignment;
import com.nhom12.nutrition.doctor.AssignmentRepository;
import com.nhom12.nutrition.doctor.Clinician;
import com.nhom12.nutrition.doctor.ClinicianRepository;
import com.nhom12.nutrition.doctor.dto.PageResponse;
import com.nhom12.nutrition.intake.AuditEventRecorder;
import com.nhom12.nutrition.patient.Patient;
import com.nhom12.nutrition.patient.PatientRepository;
import com.nhom12.nutrition.shared.error.BusinessException;
import java.time.Clock;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AppointmentService {

    private static final int MAX_PAGE_SIZE = 100;

    private final AppointmentRepository appointmentRepository;
    private final AssignmentRepository assignmentRepository;
    private final ClinicianRepository clinicianRepository;
    private final PatientRepository patientRepository;
    private final AppUserRepository appUserRepository;
    private final AuditEventRecorder auditEventRecorder;
    private final NotificationOutboxService notificationOutboxService;
    private final Clock clock;

    @Autowired
    public AppointmentService(
            AppointmentRepository appointmentRepository,
            AssignmentRepository assignmentRepository,
            ClinicianRepository clinicianRepository,
            PatientRepository patientRepository,
            AppUserRepository appUserRepository,
            AuditEventRecorder auditEventRecorder,
            NotificationOutboxService notificationOutboxService
    ) {
        this(
                appointmentRepository,
                assignmentRepository,
                clinicianRepository,
                patientRepository,
                appUserRepository,
                auditEventRecorder,
                notificationOutboxService,
                Clock.systemUTC()
        );
    }

    AppointmentService(
            AppointmentRepository appointmentRepository,
            AssignmentRepository assignmentRepository,
            ClinicianRepository clinicianRepository,
            PatientRepository patientRepository,
            AppUserRepository appUserRepository,
            AuditEventRecorder auditEventRecorder,
            NotificationOutboxService notificationOutboxService,
            Clock clock
    ) {
        this.appointmentRepository = appointmentRepository;
        this.assignmentRepository = assignmentRepository;
        this.clinicianRepository = clinicianRepository;
        this.patientRepository = patientRepository;
        this.appUserRepository = appUserRepository;
        this.auditEventRecorder = auditEventRecorder;
        this.notificationOutboxService = notificationOutboxService;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<SpecialistDirectoryItemResponse> listSpecialists() {
        return clinicianRepository.findAll().stream()
                .map(clinician -> {
                    AppUser user = appUserRepository.findById(clinician.getId()).orElse(null);
                    if (user == null || user.getStatus() != UserStatus.ACTIVE) {
                        return null;
                    }
                    return new SpecialistDirectoryItemResponse(
                            clinician.getId(),
                            user.getFullName(),
                            clinician.getRole().name(),
                            clinician.getSpecialty(),
                            clinician.getQualifications(),
                            clinician.getExperience(),
                            clinician.getAcademicTitle(),
                            clinician.getWorkContact()
                    );
                })
                .filter(item -> item != null)
                .sorted(Comparator.comparing(SpecialistDirectoryItemResponse::fullName))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<AppointmentResponse> listMyAppointments(UUID patientId) {
        return appointmentRepository.findByPatientIdOrderByCreatedAtDesc(patientId).stream()
                .map(appt -> toResponse(appt, false))
                .toList();
    }

    @Transactional
    public AppointmentResponse createAppointment(UUID patientId, CreateAppointmentRequest req) {
        if (!patientRepository.existsById(patientId)) {
            throw new BusinessException(HttpStatus.NOT_FOUND, "PATIENT_NOT_FOUND", "Không tìm thấy hồ sơ bệnh nhân");
        }
        AppUser patientUser = appUserRepository.findById(patientId)
                .orElseThrow(() -> new BusinessException(
                        HttpStatus.NOT_FOUND,
                        "PATIENT_NOT_FOUND",
                        "Không tìm thấy tài khoản bệnh nhân"
                ));
        if (patientUser.getPhoneVerifiedAt() == null) {
            throw new BusinessException(
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "PHONE_NOT_VERIFIED",
                    "Cần xác minh số điện thoại trước khi đặt lịch khám"
            );
        }
        validatePreferredWindow(req.preferredStart(), req.preferredEnd());

        UUID assignmentId = assignmentRepository.findByPatientIdAndEndedAtIsNull(patientId)
                .map(Assignment::getId)
                .orElse(null);

        Appointment saved = appointmentRepository.saveAndFlush(Appointment.requested(
                patientId,
                assignmentId,
                patientId,
                req.requestType(),
                req.preferredStart(),
                req.preferredEnd(),
                trimToNull(req.patientReason())
        ));
        notifyActiveHeadDoctors(saved.getId(), "APPT_REQUESTED:" + saved.getId());
        return toResponse(saved, false);
    }

    @Transactional
    public AppointmentResponse cancelMyAppointment(UUID appointmentId, UUID patientId) {
        Appointment appt = loadOwnedAppointment(appointmentId, patientId);
        if (appt.getStatus() != AppointmentStatus.REQUESTED
                && appt.getStatus() != AppointmentStatus.NEEDS_INFORMATION
                && appt.getStatus() != AppointmentStatus.CONFIRMED) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "APPOINTMENT_NOT_CANCELLABLE",
                    "Không thể hủy lịch khám ở trạng thái hiện tại"
            );
        }
        appt.setStatus(AppointmentStatus.CANCELLED);
        Appointment saved = appointmentRepository.save(appt);
        String cancelEventKey = "APPT_CANCELLED:" + saved.getId();
        notifyUser(saved.getConfirmedDoctorId(), saved.getId(), cancelEventKey);
        if (saved.getConfirmedBy() != null) {
            if (!saved.getConfirmedBy().equals(saved.getConfirmedDoctorId())) {
                notifyUser(saved.getConfirmedBy(), saved.getId(), cancelEventKey);
            }
        } else {
            notifyActiveHeadDoctors(saved.getId(), cancelEventKey);
        }
        return toResponse(saved, false);
    }

    @Transactional
    public AppointmentResponse acceptProposedSlot(UUID appointmentId, UUID patientId) {
        Appointment appt = loadOwnedAppointment(appointmentId, patientId);
        if (appt.getStatus() != AppointmentStatus.NEEDS_INFORMATION
                || appt.getConfirmedStart() == null
                || appt.getConfirmedEnd() == null
                || appt.getConfirmedBy() == null) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "APPOINTMENT_PROPOSAL_NOT_READY",
                    "Lịch hẹn chưa có khung giờ đề xuất hợp lệ để xác nhận"
            );
        }
        if (appt.getConfirmedStart().isBefore(clock.instant())) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "APPOINTMENT_IN_PAST",
                    "Thời gian hẹn khám đã qua, vui lòng chọn khung giờ khác"
            );
        }
        if (appt.getConfirmedDoctorId() != null
                && appointmentRepository.existsDoctorConflict(
                        appt.getConfirmedDoctorId(), appt.getId(), appt.getConfirmedStart(), appt.getConfirmedEnd())) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "DOCTOR_SCHEDULE_CONFLICT",
                    "Bác sĩ đã có lịch khám khác trùng khung giờ này"
            );
        }
        appt.setStatus(AppointmentStatus.CONFIRMED);
        Appointment saved = appointmentRepository.save(appt);

        auditEventRecorder.record(
                patientId,
                "APPOINTMENT_CONFIRMED_BY_PATIENT",
                "appointment",
                saved.getId(),
                patientId,
                null,
                Map.of("confirmedStart", saved.getConfirmedStart().toString())
        );
        String acceptedEventKey = "APPT_ACCEPTED:" + saved.getId();
        notifyUser(saved.getConfirmedBy(), saved.getId(), acceptedEventKey);
        if (saved.getConfirmedDoctorId() != null && !saved.getConfirmedDoctorId().equals(saved.getConfirmedBy())) {
            notifyUser(saved.getConfirmedDoctorId(), saved.getId(), acceptedEventKey);
        }
        return toResponse(saved, false);
    }

    @Transactional(readOnly = true)
    public PageResponse<AppointmentResponse> listForHeadDoctor(
            AppointmentStatus status,
            int page,
            int size
    ) {
        int safePage = Math.max(0, page);
        int safeSize = Math.min(MAX_PAGE_SIZE, Math.max(1, size));
        Page<Appointment> result = status != null
                ? appointmentRepository.findByStatusOrderByCreatedAtDesc(
                        status, PageRequest.of(safePage, safeSize))
                : appointmentRepository.findAllByOrderByCreatedAtDesc(
                        PageRequest.of(safePage, safeSize));
        return PageResponse.from(result.map(appt -> toResponse(appt, true)));
    }

    @Transactional
    public AppointmentResponse manageAppointment(
            UUID appointmentId,
            UUID headDoctorId,
            ManageAppointmentRequest req
    ) {
        Appointment appt = appointmentRepository.findById(appointmentId)
                .orElseThrow(() -> new BusinessException(
                        HttpStatus.NOT_FOUND,
                        "APPOINTMENT_NOT_FOUND",
                        "Không tìm thấy yêu cầu đặt lịch"
                ));

        AppointmentAction action = req.action();
        switch (action) {
            case CONFIRMED -> handleConfirm(appt, headDoctorId, req);
            case NEEDS_INFORMATION -> handleNeedsInfo(appt, headDoctorId, req);
            case DECLINED -> handleDecline(appt, req);
            case COMPLETED, NO_SHOW -> handleTerminalOutcome(appt, action, req);
        }

        Appointment saved = appointmentRepository.save(appt);
        auditEventRecorder.record(
                headDoctorId,
                "APPOINTMENT_MANAGED",
                "appointment",
                saved.getId(),
                saved.getPatientId(),
                req.response(),
                Map.of("status", saved.getStatus().name())
        );
        String patientEventKey = "APPT_" + saved.getStatus().name() + ":" + saved.getId() + ":"
                + (saved.getConfirmedStart() != null
                        ? saved.getConfirmedStart().toEpochMilli()
                        : Math.abs(String.valueOf(saved.getResponse()).hashCode()));
        notifyUser(saved.getPatientId(), saved.getId(), patientEventKey);
        if (action == AppointmentAction.CONFIRMED && saved.getConfirmedDoctorId() != null) {
            notifyUser(
                    saved.getConfirmedDoctorId(),
                    saved.getId(),
                    "APPT_ASSIGNED:" + saved.getId() + ":" + saved.getConfirmedDoctorId()
            );
        }
        return toResponse(saved, true);
    }

    @Transactional(readOnly = true)
    public List<AppointmentResponse> listForDoctor(UUID doctorId) {
        return appointmentRepository
                .findByConfirmedDoctorIdOrderByConfirmedStartAscCreatedAtDesc(doctorId)
                .stream()
                .map(appt -> toResponse(appt, true))
                .toList();
    }

    private void handleConfirm(Appointment appt, UUID headDoctorId, ManageAppointmentRequest req) {
        if (appt.getStatus() != AppointmentStatus.REQUESTED
                && appt.getStatus() != AppointmentStatus.NEEDS_INFORMATION) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "APPOINTMENT_INVALID_TRANSITION",
                    "Chỉ có thể xác nhận lịch ở trạng thái chờ duyệt hoặc cần bổ sung"
            );
        }
        validateConfirmedRange(req.confirmedStart(), req.confirmedEnd(), true);
        if (req.confirmedDoctorId() == null) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "DOCTOR_REQUIRED",
                    "Vui lòng chọn bác sĩ phụ trách lịch khám"
            );
        }
        validateDoctorExists(req.confirmedDoctorId());
        if (appointmentRepository.existsDoctorConflict(
                req.confirmedDoctorId(), appt.getId(), req.confirmedStart(), req.confirmedEnd())) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "DOCTOR_SCHEDULE_CONFLICT",
                    "Bác sĩ đã có lịch khám khác trùng khung giờ này"
            );
        }

        appt.setConfirmedStart(req.confirmedStart());
        appt.setConfirmedEnd(req.confirmedEnd());
        appt.setConfirmedDoctorId(req.confirmedDoctorId());
        appt.setConfirmedBy(headDoctorId);
        if (appt.getConfirmedStart().isBefore(clock.instant())) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "APPOINTMENT_IN_PAST",
                    "Thời gian hẹn khám đã qua, vui lòng chọn khung giờ khác"
            );
        }
        if (appt.getConfirmedDoctorId() != null
                && appointmentRepository.existsDoctorConflict(
                        appt.getConfirmedDoctorId(), appt.getId(), appt.getConfirmedStart(), appt.getConfirmedEnd())) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "DOCTOR_SCHEDULE_CONFLICT",
                    "Bác sĩ đã có lịch khám khác trùng khung giờ này"
            );
        }
        appt.setStatus(AppointmentStatus.CONFIRMED);
        if (trimToNull(req.response()) != null) {
            appt.setResponse(req.response().trim());
        }
    }

    private void handleNeedsInfo(Appointment appt, UUID headDoctorId, ManageAppointmentRequest req) {
        if (appt.getStatus() != AppointmentStatus.REQUESTED
                && appt.getStatus() != AppointmentStatus.NEEDS_INFORMATION) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "APPOINTMENT_INVALID_TRANSITION",
                    "Chỉ có thể yêu cầu bổ sung hoặc đề xuất giờ mới khi lịch chưa chốt"
            );
        }
        if (req.response() == null || req.response().isBlank()) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "RESPONSE_REQUIRED",
                    "Vui lòng nhập nội dung phản hồi hoặc ghi chú đề xuất khung giờ mới"
            );
        }
        if (req.confirmedStart() != null || req.confirmedEnd() != null) {
            validateConfirmedRange(req.confirmedStart(), req.confirmedEnd(), true);
            appt.setConfirmedStart(req.confirmedStart());
            appt.setConfirmedEnd(req.confirmedEnd());
            appt.setConfirmedBy(headDoctorId);
            if (req.confirmedDoctorId() != null) {
                validateDoctorExists(req.confirmedDoctorId());
                appt.setConfirmedDoctorId(req.confirmedDoctorId());
            }
        }
        appt.setStatus(AppointmentStatus.NEEDS_INFORMATION);
        appt.setResponse(req.response().trim());
    }

    private void handleDecline(Appointment appt, ManageAppointmentRequest req) {
        if (appt.getStatus() != AppointmentStatus.REQUESTED
                && appt.getStatus() != AppointmentStatus.NEEDS_INFORMATION) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "APPOINTMENT_INVALID_TRANSITION",
                    "Chỉ có thể từ chối lịch đang chờ duyệt hoặc cần bổ sung"
            );
        }
        if (req.response() == null || req.response().isBlank()) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "RESPONSE_REQUIRED",
                    "Vui lòng nhập lý do từ chối lịch khám"
            );
        }
        appt.setStatus(AppointmentStatus.DECLINED);
        appt.setResponse(req.response().trim());
    }

    private void handleTerminalOutcome(
            Appointment appt,
            AppointmentAction action,
            ManageAppointmentRequest req
    ) {
        if (appt.getStatus() != AppointmentStatus.CONFIRMED) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "APPOINTMENT_NOT_CONFIRMED",
                    "Chỉ có thể đánh dấu hoàn tất hoặc vắng mặt khi lịch đã được CONFIRMED"
            );
        }
        appt.setStatus(action == AppointmentAction.COMPLETED
                ? AppointmentStatus.COMPLETED
                : AppointmentStatus.NO_SHOW);
        if (trimToNull(req.response()) != null) {
            appt.setResponse(req.response().trim());
        }
    }

    private Appointment loadOwnedAppointment(UUID appointmentId, UUID patientId) {
        Appointment appt = appointmentRepository.findById(appointmentId)
                .orElseThrow(() -> new BusinessException(
                        HttpStatus.NOT_FOUND,
                        "APPOINTMENT_NOT_FOUND",
                        "Không tìm thấy lịch khám"
                ));
        if (!appt.getPatientId().equals(patientId)) {
            throw new AccessDeniedException("Bạn không có quyền thao tác trên lịch khám của bệnh nhân khác");
        }
        return appt;
    }

    private void validatePreferredWindow(Instant start, Instant end) {
        if (start != null && start.isBefore(clock.instant())) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "APPOINTMENT_IN_PAST",
                    "Thời gian mong muốn không thể nằm trong quá khứ"
            );
        }
        if (end != null && (start == null || !end.isAfter(start))) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "INVALID_TIME_RANGE",
                    "Thời gian kết thúc mong muốn phải sau thời gian bắt đầu"
            );
        }
    }

    private void validateConfirmedRange(Instant start, Instant end, boolean required) {
        if (required && (start == null || end == null)) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "INVALID_TIME_RANGE",
                    "Vui lòng nhập đầy đủ thời gian bắt đầu và kết thúc"
            );
        }
        if (start != null && start.isBefore(clock.instant())) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "APPOINTMENT_IN_PAST",
                    "Thời gian hẹn khám không thể nằm trong quá khứ"
            );
        }
        if (start != null && end != null && !end.isAfter(start)) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "INVALID_TIME_RANGE",
                    "Thời gian kết thúc phải sau thời gian bắt đầu"
            );
        }
    }

    private void validateDoctorExists(UUID doctorId) {
        if (!clinicianRepository.existsById(doctorId)) {
            throw new BusinessException(
                    HttpStatus.NOT_FOUND,
                    "DOCTOR_NOT_FOUND",
                    "Không tìm thấy bác sĩ được chọn"
            );
        }
    }

    private AppointmentResponse toResponse(Appointment appt, boolean includeVerifiedPatientPhone) {
        AppUser patientUser = appUserRepository.findById(appt.getPatientId()).orElse(null);
        Long patientCode = patientRepository.findById(appt.getPatientId())
                .map(Patient::getPatientCode)
                .orElse(null);

        // Quy tắc ẩn/hiện SĐT (UC-COMM-01): chỉ trả SĐT bệnh nhân cho BS/TK khi đã xác minh SĐT.
        String verifiedPhone = null;
        if (includeVerifiedPatientPhone && patientUser != null && patientUser.getPhoneVerifiedAt() != null) {
            verifiedPhone = patientUser.getPhone();
        }

        String confirmedDoctorName = appt.getConfirmedDoctorId() == null
                ? null
                : appUserRepository.findById(appt.getConfirmedDoctorId())
                        .map(AppUser::getFullName)
                        .orElse(null);
        String doctorWorkContact = appt.getConfirmedDoctorId() == null
                ? null
                : clinicianRepository.findById(appt.getConfirmedDoctorId())
                        .map(Clinician::getWorkContact)
                        .orElse(null);

        return new AppointmentResponse(
                appt.getId(),
                appt.getPatientId(),
                patientCode,
                patientUser != null ? patientUser.getFullName() : null,
                verifiedPhone,
                appt.getAssignmentId(),
                appt.getRequestType(),
                appt.getPreferredStart(),
                appt.getPreferredEnd(),
                appt.getPatientReason(),
                appt.getConfirmedStart(),
                appt.getConfirmedEnd(),
                appt.getConfirmedDoctorId(),
                confirmedDoctorName,
                doctorWorkContact,
                appt.getStatus(),
                appt.getResponse(),
                appt.getCreatedAt()
        );
    }

    private void notifyActiveHeadDoctors(UUID appointmentId, String eventKey) {
        for (AppUser headDoctor : appUserRepository.findByRoleAndStatus(Role.HEAD_DOCTOR, UserStatus.ACTIVE)) {
            notifyUser(headDoctor.getId(), appointmentId, eventKey);
        }
    }

    private void notifyUser(UUID userId, UUID appointmentId, String eventKey) {
        if (userId != null) {
            notificationOutboxService.enqueue(userId, Channel.IN_APP, eventKey, Source.APPOINTMENT, appointmentId);
        }
    }

    private String trimToNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
