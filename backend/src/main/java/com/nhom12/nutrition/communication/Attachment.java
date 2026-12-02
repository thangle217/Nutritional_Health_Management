package com.nhom12.nutrition.communication;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "attachment", schema = "nutrition")
public class Attachment {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", nullable = false, updatable = false)
    private UUID id;

    @Column(name = "patient_id", nullable = false)
    private UUID patientId;

    @Column(name = "intake_id")
    private UUID intakeId;

    @Column(name = "declaration_id")
    private UUID declarationId;

    @Column(name = "message_id")
    private UUID messageId;

    @Column(name = "uploaded_by", nullable = false)
    private UUID uploadedBy;

    @Column(name = "object_key", nullable = false, unique = true)
    private String objectKey;

    @Column(name = "file_name", nullable = false)
    private String fileName;

    @Column(name = "mime_type", nullable = false)
    private String mimeType;

    @Column(name = "size_bytes", nullable = false)
    private long sizeBytes;

    @Column(name = "uploaded_at", nullable = false, insertable = false, updatable = false)
    private Instant uploadedAt;

    protected Attachment() {
    }

    /**
     * Tạo bản ghi tệp đính kèm gắn với hồ sơ tiếp nhận {@code patient_intake}.
     */
    public static Attachment forIntake(
            UUID patientId,
            UUID intakeId,
            UUID uploadedBy,
            String objectKey,
            String fileName,
            String mimeType,
            long sizeBytes
    ) {
        Attachment attachment = new Attachment();
        attachment.patientId = patientId;
        attachment.intakeId = intakeId;
        attachment.uploadedBy = uploadedBy;
        attachment.objectKey = objectKey;
        attachment.fileName = fileName;
        attachment.mimeType = mimeType;
        attachment.sizeBytes = sizeBytes;
        return attachment;
    }

    public UUID getId() {
        return id;
    }

    public UUID getPatientId() {
        return patientId;
    }

    public UUID getIntakeId() {
        return intakeId;
    }

    public UUID getDeclarationId() {
        return declarationId;
    }

    public UUID getMessageId() {
        return messageId;
    }

    public UUID getUploadedBy() {
        return uploadedBy;
    }

    public String getObjectKey() {
        return objectKey;
    }

    public String getFileName() {
        return fileName;
    }

    public String getMimeType() {
        return mimeType;
    }

    public long getSizeBytes() {
        return sizeBytes;
    }

    public Instant getUploadedAt() {
        return uploadedAt;
    }
}
