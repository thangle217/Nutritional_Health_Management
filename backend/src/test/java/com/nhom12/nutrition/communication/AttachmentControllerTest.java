package com.nhom12.nutrition.communication;

import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.nhom12.nutrition.auth.AuthStore;
import com.nhom12.nutrition.auth.AuthTokens;
import com.nhom12.nutrition.doctor.AssignmentAccessGuard;
import com.nhom12.nutrition.doctor.CurrentActorProvider;
import com.nhom12.nutrition.shared.config.SecurityConfig;
import com.nhom12.nutrition.shared.error.GlobalExceptionHandler;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(controllers = AttachmentController.class)
@Import({GlobalExceptionHandler.class, SecurityConfig.class, CurrentActorProvider.class})
@ActiveProfiles("test")
class AttachmentControllerTest {

    private static final String OWNER_PATIENT_ID = "11111111-1111-4111-8111-111111111111";
    private static final String OTHER_PATIENT_ID = "44444444-4444-4444-8444-444444444444";
    private static final String DOCTOR_ID = "22222222-2222-4222-8222-222222222222";
    private static final String HEAD_DOCTOR_ID = "33333333-3333-4333-8333-333333333333";

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private AuthStore authStore;
    @MockitoBean
    private AuthTokens authTokens;
    @MockitoBean
    private AttachmentRepository attachmentRepository;
    @MockitoBean
    private FileStorageService fileStorageService;
    @MockitoBean
    private AssignmentAccessGuard assignmentAccessGuard;

    @Test
    @WithMockUser(username = OWNER_PATIENT_ID, roles = "PATIENT")
    void ownerPatientCanDownloadAttachment() throws Exception {
        UUID attachmentId = sampleAttachment(UUID.fromString(OWNER_PATIENT_ID));

        mockMvc.perform(get("/api/v1/attachments/{id}/download", attachmentId))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(content().contentType("application/pdf"))
                .andExpect(content().bytes("pdf-data".getBytes()));
    }

    @Test
    @WithMockUser(username = OTHER_PATIENT_ID, roles = "PATIENT")
    void otherPatientGets403Idor() throws Exception {
        UUID attachmentId = sampleAttachment(UUID.fromString(OWNER_PATIENT_ID));

        mockMvc.perform(get("/api/v1/attachments/{id}/download", attachmentId))
                .andExpect(status().isForbidden());
    }

    @Test
    @WithMockUser(username = DOCTOR_ID, roles = "DOCTOR")
    void formerDoctorGets403WhenNotActive() throws Exception {
        UUID ownerId = UUID.fromString(OWNER_PATIENT_ID);
        UUID attachmentId = sampleAttachment(ownerId);
        doThrow(new AccessDeniedException("Không còn phụ trách"))
                .when(assignmentAccessGuard).requireActiveDoctor(UUID.fromString(DOCTOR_ID), ownerId);

        mockMvc.perform(get("/api/v1/attachments/{id}/download", attachmentId))
                .andExpect(status().isForbidden());
    }

    @Test
    @WithMockUser(username = DOCTOR_ID, roles = "DOCTOR")
    void activeDoctorCanDownloadAttachment() throws Exception {
        UUID ownerId = UUID.fromString(OWNER_PATIENT_ID);
        UUID attachmentId = sampleAttachment(ownerId);

        mockMvc.perform(get("/api/v1/attachments/{id}/download", attachmentId))
                .andExpect(status().isOk())
                .andExpect(content().bytes("pdf-data".getBytes()));
    }

    @Test
    @WithMockUser(username = HEAD_DOCTOR_ID, roles = "HEAD_DOCTOR")
    void headDoctorCanDownloadAttachment() throws Exception {
        UUID attachmentId = sampleAttachment(UUID.fromString(OWNER_PATIENT_ID));

        mockMvc.perform(get("/api/v1/attachments/{id}/download", attachmentId))
                .andExpect(status().isOk())
                .andExpect(content().bytes("pdf-data".getBytes()));
    }

    private UUID sampleAttachment(UUID ownerPatientId) {
        UUID attachmentId = UUID.randomUUID();
        Attachment attachment = Attachment.forIntake(
                ownerPatientId,
                UUID.randomUUID(),
                ownerPatientId,
                "obj.pdf",
                "ketqua.pdf",
                "application/pdf",
                8L
        );
        when(attachmentRepository.findById(attachmentId)).thenReturn(Optional.of(attachment));
        when(fileStorageService.load("obj.pdf")).thenReturn(new ByteArrayResource("pdf-data".getBytes()));
        return attachmentId;
    }
}
