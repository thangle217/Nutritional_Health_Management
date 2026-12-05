package com.nhom12.nutrition.intake.dto;

import com.nhom12.nutrition.patient.IntakeStatus;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record IntakeResponse(
        UUID id,
        UUID patientId,
        boolean previouslyExaminedHere,
        UUID requestedDoctorId,
        String facilityVisitRef,
        String declarationNotes,
        IntakeStatus status,
        Instant submittedAt,
        UUID reviewedBy,
        Instant reviewedAt,
        String response,
        List<AttachmentResponse> attachments
) {
}
