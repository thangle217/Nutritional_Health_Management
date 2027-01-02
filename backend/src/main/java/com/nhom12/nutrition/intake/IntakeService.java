package com.nhom12.nutrition.intake;

import com.nhom12.nutrition.auth.AppUser;
import com.nhom12.nutrition.auth.AppUserRepository;
import com.nhom12.nutrition.auth.Role;
import com.nhom12.nutrition.auth.UserStatus;
import com.nhom12.nutrition.communication.Attachment;
import com.nhom12.nutrition.communication.AttachmentRepository;
import com.nhom12.nutrition.communication.FileStorageService;
import com.nhom12.nutrition.communication.FileStorageService.StoredFile;
import com.nhom12.nutrition.communication.NotificationOutboxService;
import com.nhom12.nutrition.communication.NotificationOutboxService.Channel;
import com.nhom12.nutrition.communication.NotificationOutboxService.Source;
import com.nhom12.nutrition.doctor.AssignmentRepository;
import com.nhom12.nutrition.doctor.ClinicianRepository;
import com.nhom12.nutrition.doctor.dto.PageResponse;
import com.nhom12.nutrition.intake.dto.AttachmentResponse;
import com.nhom12.nutrition.intake.dto.CreateIntakeRequest;
import com.nhom12.nutrition.intake.dto.DoctorOptionResponse;
import com.nhom12.nutrition.intake.dto.IntakeResponse;
import com.nhom12.nutrition.intake.dto.ReviewIntakeRequest;
import com.nhom12.nutrition.intake.dto.ReviewIntakeRequest.IntakeDecision;
import com.nhom12.nutrition.intake.dto.UpdateIntakeRequest;
import com.nhom12.nutrition.patient.IntakeStatus;
import com.nhom12.nutrition.patient.Patient;
import com.nhom12.nutrition.patient.PatientIntake;
import com.nhom12.nutrition.patient.PatientRepository;
import com.nhom12.nutrition.shared.error.BusinessException;
import java.time.Instant;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.beans.BeanUtils;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
public class IntakeService {

    private static final Set<IntakeStatus> OPEN_STATUSES = EnumSet.of(
            IntakeStatus.DRAFT,
            IntakeStatus.SUBMITTED,
            IntakeStatus.NEEDS_INFORMATION
    );
    private static final int MAX_PAGE_SIZE = 100;

    private final PatientIntakeRepository patientIntakeRepository;
    private final AttachmentRepository attachmentRepository;
    private final FileStorageService fileStorageService;
    private final PatientRepository patientRepository;
    private final AppUserRepository appUserRepository;
    private final ClinicianRepository clinicianRepository;
    private final AssignmentRepository assignmentRepository;
    private final AuditEventRecorder auditEventRecorder;
    private final NotificationOutboxService notificationOutboxService;

    public IntakeService(
            PatientIntakeRepository patientIntakeRepository,
            AttachmentRepository attachmentRepository,
            FileStorageService fileStorageService,
            PatientRepository patientRepository,
            AppUserRepository appUserRepository,
            ClinicianRepository clinicianRepository,
            AssignmentRepository assignmentRepository,
            AuditEventRecorder auditEventRecorder,
            NotificationOutboxService notificationOutboxService
    ) {
        this.patientIntakeRepository = patientIntakeRepository;
        this.attachmentRepository = attachmentRepository;
        this.fileStorageService = fileStorageService;
        this.patientRepository = patientRepository;
        this.appUserRepository = appUserRepository;
        this.clinicianRepository = clinicianRepository;
        this.assignmentRepository = assignmentRepository;
        this.auditEventRecorder = auditEventRecorder;
        this.notificationOutboxService = notificationOutboxService;
    }

    @Transactional(readOnly = true)
    public List<DoctorOptionResponse> listDoctorOptions() {
        return assignmentRepository.findAllDoctorTrackingLoads().stream()
                .map(row -> new DoctorOptionResponse(row.getDoctorId(), row.getFullName(), row.getSpecialty()))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<IntakeResponse> listMyIntakes(UUID patientId) {
        return patientIntakeRepository.findByPatientIdOrderBySubmittedAtDescIdDesc(patientId).stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public IntakeResponse getMyIntake(UUID intakeId, UUID patientId) {
        PatientIntake intake = loadOwnedIntake(intakeId, patientId);
        return toResponse(intake);
    }

    @Transactional
    public IntakeResponse createIntake(UUID patientId, CreateIntakeRequest req) {
        if (!patientRepository.existsById(patientId)) {
            throw new BusinessException(HttpStatus.NOT_FOUND, "PATIENT_NOT_FOUND", "Không tìm thấy hồ sơ bệnh nhân");
        }
        if (patientIntakeRepository.existsByPatientIdAndStatusIn(patientId, OPEN_STATUSES)) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "OPEN_INTAKE_EXISTS",
                    "Bạn đang có một hồ sơ tiếp nhận đang mở"
            );
        }
        validateRequestedDoctor(req.requestedDoctorId());

        // PatientIntake có constructor protected tại package patient nên khởi tạo qua BeanUtils để giữ nguyên file bảo vệ.
        PatientIntake intake = BeanUtils.instantiateClass(PatientIntake.class);
        intake.setPatientId(patientId);
        intake.setPreviouslyExaminedHere(req.previouslyExaminedHere());
        intake.setRequestedDoctorId(req.requestedDoctorId());
        intake.setFacilityVisitRef(req.facilityVisitRef());
        intake.setDeclarationNotes(req.declarationNotes());

        if (req.submitNow()) {
            requirePhoneVerified(patientId);
            intake.setStatus(IntakeStatus.SUBMITTED);
            intake.setSubmittedAt(Instant.now());
        } else {
            intake.setStatus(IntakeStatus.DRAFT);
        }

        try {
            PatientIntake saved = patientIntakeRepository.saveAndFlush(intake);
            if (req.submitNow()) {
                notifyActiveHeadDoctors(
                        saved.getId(),
                        "INTAKE_SUBMITTED:" + saved.getId() + ":" + saved.getSubmittedAt().toEpochMilli()
                );
            }
            return toResponse(saved);
        } catch (DataIntegrityViolationException ex) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "OPEN_INTAKE_EXISTS",
                    "Bạn đang có một hồ sơ tiếp nhận đang mở"
            );
        }
    }

    @Transactional
    public IntakeResponse updateIntake(UUID intakeId, UUID patientId, UpdateIntakeRequest req) {
        PatientIntake intake = loadOwnedIntake(intakeId, patientId);
        if (intake.getStatus() != IntakeStatus.DRAFT && intake.getStatus() != IntakeStatus.NEEDS_INFORMATION) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "INTAKE_NOT_EDITABLE",
                    "Chỉ có thể chỉnh sửa hồ sơ ở trạng thái nháp hoặc cần bổ sung thông tin"
            );
        }
        validateRequestedDoctor(req.requestedDoctorId());

        intake.setPreviouslyExaminedHere(req.previouslyExaminedHere());
        intake.setRequestedDoctorId(req.requestedDoctorId());
        intake.setFacilityVisitRef(req.facilityVisitRef());
        intake.setDeclarationNotes(req.declarationNotes());

        return toResponse(patientIntakeRepository.save(intake));
    }

    @Transactional
    public IntakeResponse submitIntake(UUID intakeId, UUID patientId) {
        PatientIntake intake = loadOwnedIntake(intakeId, patientId);
        if (intake.getStatus() != IntakeStatus.DRAFT && intake.getStatus() != IntakeStatus.NEEDS_INFORMATION) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "INTAKE_INVALID_TRANSITION",
                    "Chỉ có thể nộp hồ sơ ở trạng thái nháp hoặc cần bổ sung thông tin"
            );
        }
        requirePhoneVerified(patientId);

        intake.setStatus(IntakeStatus.SUBMITTED);
        intake.setSubmittedAt(Instant.now());
        PatientIntake saved = patientIntakeRepository.save(intake);
        notifyActiveHeadDoctors(
                saved.getId(),
                "INTAKE_SUBMITTED:" + saved.getId() + ":" + saved.getSubmittedAt().toEpochMilli()
        );
        return toResponse(saved);
    }

    @Transactional
    public IntakeResponse withdrawIntake(UUID intakeId, UUID patientId) {
        PatientIntake intake = loadOwnedIntake(intakeId, patientId);
        if (!OPEN_STATUSES.contains(intake.getStatus())) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "INTAKE_INVALID_TRANSITION",
                    "Chỉ có thể rút hồ sơ tiếp nhận đang mở"
            );
        }
        IntakeStatus previousStatus = intake.getStatus();
        intake.setStatus(IntakeStatus.WITHDRAWN);
        PatientIntake saved = patientIntakeRepository.save(intake);
        if (previousStatus == IntakeStatus.SUBMITTED || previousStatus == IntakeStatus.NEEDS_INFORMATION) {
            notifyActiveHeadDoctors(saved.getId(), "INTAKE_WITHDRAWN:" + saved.getId());
        }
        return toResponse(saved);
    }

    @Transactional
    public void deleteDraftIntake(UUID intakeId, UUID patientId) {
        PatientIntake intake = loadOwnedIntake(intakeId, patientId);
        if (intake.getStatus() != IntakeStatus.DRAFT) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "INTAKE_ONLY_DRAFT_DELETABLE",
                    "Chỉ được xóa hồ sơ tiếp nhận ở trạng thái nháp"
            );
        }
        List<Attachment> attachments = attachmentRepository.findByIntakeIdOrderByUploadedAtAsc(intakeId);
        if (!attachments.isEmpty()) {
            attachmentRepository.deleteAll(attachments);
            for (Attachment attachment : attachments) {
                fileStorageService.deleteQuietly(attachment.getObjectKey());
            }
        }
        patientIntakeRepository.delete(intake);
    }

    @Transactional
    public AttachmentResponse uploadAttachment(UUID intakeId, UUID patientId, MultipartFile file) {
        PatientIntake intake = loadOwnedIntake(intakeId, patientId);
        if (intake.getStatus() != IntakeStatus.DRAFT && intake.getStatus() != IntakeStatus.NEEDS_INFORMATION) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "INTAKE_NOT_EDITABLE",
                    "Chỉ có thể đính kèm tệp khi hồ sơ đang nháp hoặc cần bổ sung thông tin"
            );
        }
        StoredFile stored = fileStorageService.store(file);
        try {
            Attachment saved = attachmentRepository.save(Attachment.forIntake(
                    patientId,
                    intakeId,
                    patientId,
                    stored.objectKey(),
                    stored.fileName(),
                    stored.mimeType(),
                    stored.sizeBytes()
            ));
            return toAttachmentResponse(saved);
        } catch (RuntimeException ex) {
            fileStorageService.deleteQuietly(stored.objectKey());
            throw ex;
        }
    }

    @Transactional(readOnly = true)
    public PageResponse<IntakeResponse> listIntakesForHeadDoctor(IntakeStatus status, int page, int size) {
        int safePage = Math.max(0, page);
        int safeSize = Math.min(MAX_PAGE_SIZE, Math.max(1, size));
        Pageable pageable = PageRequest.of(
                safePage,
                safeSize,
                Sort.by(Sort.Order.desc("submittedAt"), Sort.Order.desc("id"))
        );
        Page<PatientIntake> pageResult = status != null
                ? patientIntakeRepository.findByStatus(status, pageable)
                : patientIntakeRepository.findAll(pageable);
        return PageResponse.from(pageResult.map(this::toResponse));
    }

    @Transactional(readOnly = true)
    public IntakeResponse getIntakeForHeadDoctor(UUID intakeId) {
        PatientIntake intake = findIntakeOrThrow(intakeId);
        return toResponse(intake);
    }

    @Transactional
    public IntakeResponse reviewIntake(UUID intakeId, UUID headDoctorId, ReviewIntakeRequest req) {
        PatientIntake intake = findIntakeOrThrow(intakeId);
        if (intake.getStatus() != IntakeStatus.SUBMITTED) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "INTAKE_NOT_REVIEWABLE",
                    "Chỉ có thể duyệt hồ sơ đang ở trạng thái đã nộp"
            );
        }
        if ((req.decision() == IntakeDecision.NEEDS_INFORMATION || req.decision() == IntakeDecision.DECLINED)
                && (req.response() == null || req.response().isBlank())) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "REVIEW_RESPONSE_REQUIRED",
                    "Vui lòng nhập nội dung phản hồi khi yêu cầu bổ sung hoặc từ chối"
            );
        }

        IntakeStatus nextStatus = switch (req.decision()) {
            case VERIFIED -> IntakeStatus.VERIFIED;
            case NEEDS_INFORMATION -> IntakeStatus.NEEDS_INFORMATION;
            case DECLINED -> IntakeStatus.DECLINED;
        };

        intake.setStatus(nextStatus);
        intake.setReviewedBy(headDoctorId);
        intake.setReviewedAt(Instant.now());
        intake.setResponse(req.response());
        PatientIntake saved = patientIntakeRepository.save(intake);

        auditEventRecorder.record(
                headDoctorId,
                "INTAKE_REVIEWED",
                "patient_intake",
                saved.getId(),
                saved.getPatientId(),
                req.response(),
                Map.of("decision", nextStatus.name())
        );
        notificationOutboxService.enqueue(
                saved.getPatientId(),
                Channel.IN_APP,
                "INTAKE_" + nextStatus.name() + ":" + saved.getId() + ":" + saved.getReviewedAt().toEpochMilli(),
                Source.WORKFLOW,
                saved.getId()
        );

        return toResponse(saved);
    }

    private void notifyActiveHeadDoctors(UUID intakeId, String eventKey) {
        for (AppUser headDoctor : appUserRepository.findByRoleAndStatus(Role.HEAD_DOCTOR, UserStatus.ACTIVE)) {
            notificationOutboxService.enqueue(
                    headDoctor.getId(),
                    Channel.IN_APP,
                    eventKey,
                    Source.WORKFLOW,
                    intakeId
            );
        }
    }

    private PatientIntake loadOwnedIntake(UUID intakeId, UUID patientId) {
        PatientIntake intake = findIntakeOrThrow(intakeId);
        if (!intake.getPatientId().equals(patientId)) {
            throw new AccessDeniedException("Bạn không có quyền truy cập hồ sơ tiếp nhận của bệnh nhân khác");
        }
        return intake;
    }

    private PatientIntake findIntakeOrThrow(UUID intakeId) {
        return patientIntakeRepository.findById(intakeId)
                .orElseThrow(() -> new BusinessException(
                        HttpStatus.NOT_FOUND,
                        "INTAKE_NOT_FOUND",
                        "Không tìm thấy hồ sơ tiếp nhận"
                ));
    }

    private void validateRequestedDoctor(UUID requestedDoctorId) {
        if (requestedDoctorId != null && !clinicianRepository.existsById(requestedDoctorId)) {
            throw new BusinessException(
                    HttpStatus.NOT_FOUND,
                    "DOCTOR_NOT_FOUND",
                    "Không tìm thấy bác sĩ được yêu cầu"
            );
        }
    }

    private void requirePhoneVerified(UUID patientId) {
        AppUser user = appUserRepository.findById(patientId)
                .orElseThrow(() -> new BusinessException(
                        HttpStatus.NOT_FOUND,
                        "PATIENT_NOT_FOUND",
                        "Không tìm thấy tài khoản bệnh nhân"
                ));
        if (user.getPhoneVerifiedAt() == null) {
            throw new BusinessException(
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "PHONE_NOT_VERIFIED",
                    "Cần xác minh số điện thoại trước khi gửi yêu cầu tiếp nhận"
            );
        }
    }

    private IntakeResponse toResponse(PatientIntake intake) {
        List<AttachmentResponse> attachments = attachmentRepository
                .findByIntakeIdOrderByUploadedAtAsc(intake.getId())
                .stream()
                .map(this::toAttachmentResponse)
                .toList();
        String patientFullName = appUserRepository.findById(intake.getPatientId())
                .map(AppUser::getFullName)
                .orElse(null);
        Long patientCode = patientRepository.findById(intake.getPatientId())
                .map(Patient::getPatientCode)
                .orElse(null);
        String requestedDoctorName = intake.getRequestedDoctorId() == null
                ? null
                : appUserRepository.findById(intake.getRequestedDoctorId())
                        .map(AppUser::getFullName)
                        .orElse(null);
        return new IntakeResponse(
                intake.getId(),
                intake.getPatientId(),
                patientFullName,
                patientCode,
                intake.isPreviouslyExaminedHere(),
                intake.getRequestedDoctorId(),
                requestedDoctorName,
                intake.getFacilityVisitRef(),
                intake.getDeclarationNotes(),
                intake.getStatus(),
                intake.getSubmittedAt(),
                intake.getReviewedBy(),
                intake.getReviewedAt(),
                intake.getResponse(),
                attachments
        );
    }

    private AttachmentResponse toAttachmentResponse(Attachment attachment) {
        return new AttachmentResponse(
                attachment.getId(),
                attachment.getFileName(),
                attachment.getMimeType(),
                attachment.getSizeBytes(),
                attachment.getUploadedAt(),
                "/api/v1/attachments/" + attachment.getId() + "/download"
        );
    }
}
