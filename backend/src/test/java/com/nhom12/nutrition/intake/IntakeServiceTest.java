package com.nhom12.nutrition.intake;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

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
import com.nhom12.nutrition.intake.dto.AttachmentResponse;
import com.nhom12.nutrition.intake.dto.CreateIntakeRequest;
import com.nhom12.nutrition.intake.dto.IntakeResponse;
import com.nhom12.nutrition.intake.dto.ReviewIntakeRequest;
import com.nhom12.nutrition.intake.dto.ReviewIntakeRequest.IntakeDecision;
import com.nhom12.nutrition.intake.dto.UpdateIntakeRequest;
import com.nhom12.nutrition.patient.IntakeStatus;
import com.nhom12.nutrition.patient.PatientIntake;
import com.nhom12.nutrition.patient.PatientRepository;
import com.nhom12.nutrition.shared.error.BusinessException;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.beans.BeanUtils;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.test.util.ReflectionTestUtils;

@ExtendWith(MockitoExtension.class)
class IntakeServiceTest {

    @Mock
    private PatientIntakeRepository patientIntakeRepository;
    @Mock
    private AttachmentRepository attachmentRepository;
    @Mock
    private FileStorageService fileStorageService;
    @Mock
    private PatientRepository patientRepository;
    @Mock
    private AppUserRepository appUserRepository;
    @Mock
    private ClinicianRepository clinicianRepository;
    @Mock
    private AssignmentRepository assignmentRepository;
    @Mock
    private AuditEventRecorder auditEventRecorder;
    @Mock
    private NotificationOutboxService notificationOutboxService;

    private IntakeService intakeService;

    private final UUID patientId = UUID.randomUUID();
    private final UUID otherPatientId = UUID.randomUUID();
    private final UUID headDoctorId = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        intakeService = new IntakeService(
                patientIntakeRepository,
                attachmentRepository,
                fileStorageService,
                patientRepository,
                appUserRepository,
                clinicianRepository,
                assignmentRepository,
                auditEventRecorder,
                notificationOutboxService
        );
    }

    @Test
    void createAndSubmitFailsWhenPhoneNotVerified() {
        when(patientRepository.existsById(patientId)).thenReturn(true);
        when(patientIntakeRepository.existsByPatientIdAndStatusIn(eq(patientId), any())).thenReturn(false);

        AppUser user = BeanUtils.instantiateClass(AppUser.class);
        user.setPhoneVerifiedAt(null);
        when(appUserRepository.findById(patientId)).thenReturn(Optional.of(user));

        CreateIntakeRequest req = new CreateIntakeRequest(false, null, null, "Ghi chú", true);

        assertThatThrownBy(() -> intakeService.createIntake(patientId, req))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> {
                    BusinessException be = (BusinessException) ex;
                    assertThat(be.getStatus()).isEqualTo(HttpStatus.UNPROCESSABLE_ENTITY);
                    assertThat(be.getCode()).isEqualTo("PHONE_NOT_VERIFIED");
                });
    }

    @Test
    void createFailsWith409WhenOpenIntakeAlreadyExists() {
        when(patientRepository.existsById(patientId)).thenReturn(true);
        when(patientIntakeRepository.existsByPatientIdAndStatusIn(eq(patientId), any())).thenReturn(true);

        CreateIntakeRequest req = new CreateIntakeRequest(true, null, "HS-01", null, false);

        assertThatThrownBy(() -> intakeService.createIntake(patientId, req))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> {
                    BusinessException be = (BusinessException) ex;
                    assertThat(be.getStatus()).isEqualTo(HttpStatus.CONFLICT);
                    assertThat(be.getCode()).isEqualTo("OPEN_INTAKE_EXISTS");
                });
    }

    @Test
    void submitSucceedsWhenPhoneVerified() {
        UUID intakeId = UUID.randomUUID();
        PatientIntake draft = newIntake(intakeId, patientId, IntakeStatus.DRAFT);

        AppUser user = BeanUtils.instantiateClass(AppUser.class);
        user.setPhoneVerifiedAt(Instant.now());

        AppUser headDoctor = BeanUtils.instantiateClass(AppUser.class);
        ReflectionTestUtils.setField(headDoctor, "id", headDoctorId);

        when(patientIntakeRepository.findById(intakeId)).thenReturn(Optional.of(draft));
        when(appUserRepository.findById(patientId)).thenReturn(Optional.of(user));
        when(appUserRepository.findByRoleAndStatus(Role.HEAD_DOCTOR, UserStatus.ACTIVE))
                .thenReturn(List.of(headDoctor));
        when(patientIntakeRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(attachmentRepository.findByIntakeIdOrderByUploadedAtAsc(intakeId)).thenReturn(List.of());

        IntakeResponse res = intakeService.submitIntake(intakeId, patientId);

        assertThat(res.status()).isEqualTo(IntakeStatus.SUBMITTED);
        assertThat(res.submittedAt()).isNotNull();
        verify(notificationOutboxService).enqueue(
                eq(headDoctorId),
                eq(Channel.IN_APP),
                org.mockito.ArgumentMatchers.startsWith("INTAKE_SUBMITTED:" + intakeId + ":"),
                eq(Source.WORKFLOW),
                eq(intakeId)
        );
    }

    @Test
    void withdrawSubmittedIntakeNotifiesHeadDoctors() {
        UUID intakeId = UUID.randomUUID();
        PatientIntake submitted = newIntake(intakeId, patientId, IntakeStatus.SUBMITTED);
        AppUser headDoctor = BeanUtils.instantiateClass(AppUser.class);
        ReflectionTestUtils.setField(headDoctor, "id", headDoctorId);

        when(patientIntakeRepository.findById(intakeId)).thenReturn(Optional.of(submitted));
        when(appUserRepository.findByRoleAndStatus(Role.HEAD_DOCTOR, UserStatus.ACTIVE))
                .thenReturn(List.of(headDoctor));
        when(patientIntakeRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(attachmentRepository.findByIntakeIdOrderByUploadedAtAsc(intakeId)).thenReturn(List.of());

        IntakeResponse res = intakeService.withdrawIntake(intakeId, patientId);

        assertThat(res.status()).isEqualTo(IntakeStatus.WITHDRAWN);
        verify(notificationOutboxService).enqueue(
                headDoctorId, Channel.IN_APP, "INTAKE_WITHDRAWN:" + intakeId, Source.WORKFLOW, intakeId);
    }

    @Test
    void idorAccessThrowsAccessDeniedException() {
        UUID intakeId = UUID.randomUUID();
        PatientIntake intake = newIntake(intakeId, otherPatientId, IntakeStatus.DRAFT);
        when(patientIntakeRepository.findById(intakeId)).thenReturn(Optional.of(intake));

        assertThatThrownBy(() -> intakeService.getMyIntake(intakeId, patientId))
                .isInstanceOf(AccessDeniedException.class);
        assertThatThrownBy(() -> intakeService.updateIntake(
                intakeId, patientId, new UpdateIntakeRequest(false, null, null, null)))
                .isInstanceOf(AccessDeniedException.class);
        assertThatThrownBy(() -> intakeService.deleteDraftIntake(intakeId, patientId))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void uploadAttachmentPersistsMetadataWhenDraft() {
        UUID intakeId = UUID.randomUUID();
        PatientIntake intake = newIntake(intakeId, patientId, IntakeStatus.DRAFT);
        MockMultipartFile file = new MockMultipartFile(
                "file", "lab.pdf", "application/pdf", "pdf-bytes".getBytes());

        when(patientIntakeRepository.findById(intakeId)).thenReturn(Optional.of(intake));
        when(fileStorageService.store(file))
                .thenReturn(new StoredFile("uuid.pdf", "lab.pdf", "application/pdf", 9L));
        when(attachmentRepository.save(any())).thenAnswer(inv -> {
            Attachment saved = inv.getArgument(0);
            ReflectionTestUtils.setField(saved, "id", UUID.randomUUID());
            return saved;
        });

        AttachmentResponse res = intakeService.uploadAttachment(intakeId, patientId, file);

        assertThat(res.fileName()).isEqualTo("lab.pdf");
        assertThat(res.mimeType()).isEqualTo("application/pdf");
        assertThat(res.downloadUrl()).startsWith("/api/v1/attachments/");
    }

    @Test
    void headDoctorReviewNeedsInfoRequiresResponseAndVerifyWritesAudit() {
        UUID intakeId = UUID.randomUUID();
        PatientIntake submitted = newIntake(intakeId, patientId, IntakeStatus.SUBMITTED);
        when(patientIntakeRepository.findById(intakeId)).thenReturn(Optional.of(submitted));

        assertThatThrownBy(() -> intakeService.reviewIntake(
                intakeId, headDoctorId, new ReviewIntakeRequest(IntakeDecision.NEEDS_INFORMATION, "  ")))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> {
                    BusinessException be = (BusinessException) ex;
                    assertThat(be.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
                    assertThat(be.getCode()).isEqualTo("REVIEW_RESPONSE_REQUIRED");
                });

        when(patientIntakeRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(attachmentRepository.findByIntakeIdOrderByUploadedAtAsc(intakeId)).thenReturn(List.of());

        IntakeResponse verified = intakeService.reviewIntake(
                intakeId, headDoctorId, new ReviewIntakeRequest(IntakeDecision.VERIFIED, "Đủ điều kiện"));

        assertThat(verified.status()).isEqualTo(IntakeStatus.VERIFIED);
        assertThat(verified.reviewedBy()).isEqualTo(headDoctorId);
        assertThat(verified.reviewedAt()).isNotNull();
        verify(auditEventRecorder).record(
                eq(headDoctorId),
                eq("INTAKE_REVIEWED"),
                eq("patient_intake"),
                eq(intakeId),
                eq(patientId),
                eq("Đủ điều kiện"),
                eq(Map.of("decision", "VERIFIED"))
        );
        verify(notificationOutboxService).enqueue(
                eq(patientId),
                eq(Channel.IN_APP),
                org.mockito.ArgumentMatchers.startsWith("INTAKE_VERIFIED:" + intakeId + ":"),
                eq(Source.WORKFLOW),
                eq(intakeId)
        );
    }

    private PatientIntake newIntake(UUID id, UUID ownerId, IntakeStatus status) {
        PatientIntake intake = BeanUtils.instantiateClass(PatientIntake.class);
        ReflectionTestUtils.setField(intake, "id", id);
        intake.setPatientId(ownerId);
        intake.setStatus(status);
        return intake;
    }
}
