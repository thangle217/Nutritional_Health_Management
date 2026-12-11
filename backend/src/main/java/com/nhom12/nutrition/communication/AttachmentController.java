package com.nhom12.nutrition.communication;

import com.nhom12.nutrition.auth.Role;
import com.nhom12.nutrition.doctor.AssignmentAccessGuard;
import com.nhom12.nutrition.doctor.CurrentActor;
import com.nhom12.nutrition.doctor.CurrentActorProvider;
import com.nhom12.nutrition.shared.error.BusinessException;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import org.springframework.core.io.Resource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/attachments")
public class AttachmentController {

    private final AttachmentRepository attachmentRepository;
    private final FileStorageService fileStorageService;
    private final CurrentActorProvider currentActorProvider;
    private final AssignmentAccessGuard assignmentAccessGuard;

    public AttachmentController(
            AttachmentRepository attachmentRepository,
            FileStorageService fileStorageService,
            CurrentActorProvider currentActorProvider,
            AssignmentAccessGuard assignmentAccessGuard
    ) {
        this.attachmentRepository = attachmentRepository;
        this.fileStorageService = fileStorageService;
        this.currentActorProvider = currentActorProvider;
        this.assignmentAccessGuard = assignmentAccessGuard;
    }

    @GetMapping("/{id}/download")
    @PreAuthorize("hasAnyRole('PATIENT', 'DOCTOR', 'HEAD_DOCTOR')")
    public ResponseEntity<Resource> downloadAttachment(@PathVariable UUID id) {
        CurrentActor actor = currentActorProvider.requireRole(Role.PATIENT, Role.DOCTOR, Role.HEAD_DOCTOR);
        Attachment attachment = attachmentRepository.findById(id)
                .orElseThrow(() -> new BusinessException(
                        HttpStatus.NOT_FOUND,
                        "ATTACHMENT_NOT_FOUND",
                        "Không tìm thấy tệp đính kèm"
                ));

        authorizeDownload(actor, attachment);

        Resource resource = fileStorageService.load(attachment.getObjectKey());
        ContentDisposition disposition = ContentDisposition.attachment()
                .filename(attachment.getFileName(), StandardCharsets.UTF_8)
                .build();

        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(attachment.getMimeType()))
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
                .header("X-Content-Type-Options", "nosniff")
                .body(resource);
    }

    private void authorizeDownload(CurrentActor actor, Attachment attachment) {
        if (attachment.getMessageId() != null) {
            if (!attachmentRepository.canReadMessageFile(attachment.getMessageId(), attachment.getPatientId(),
                    actor.userId(), actor.role() == Role.PATIENT)) {
                throw new AccessDeniedException("Bạn không có quyền tải tệp của hội thoại này");
            }
            return;
        }
        if (actor.role() == Role.HEAD_DOCTOR) {
            return;
        }
        if (actor.role() == Role.PATIENT) {
            if (!attachment.getPatientId().equals(actor.userId())) {
                throw new AccessDeniedException("Bạn không có quyền tải tệp của bệnh nhân khác");
            }
            return;
        }
        if (actor.role() == Role.DOCTOR) {
            assignmentAccessGuard.requireActiveDoctor(actor.userId(), attachment.getPatientId());
            return;
        }
        throw new AccessDeniedException("Bạn không có quyền truy cập tệp này");
    }
}
