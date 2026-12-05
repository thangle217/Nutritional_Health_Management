package com.nhom12.nutrition.intake.dto;

import java.time.Instant;
import java.util.UUID;

public record AttachmentResponse(
        UUID id,
        String fileName,
        String mimeType,
        long sizeBytes,
        Instant uploadedAt,
        String downloadUrl
) {
}
