package com.nhom12.nutrition.doctor.dto;

import java.time.Instant;
import java.util.UUID;

public record AssignmentCandidateResponse(
        UUID patientId,
        Long patientCode,
        String fullName,
        UUID intakeId,
        Instant verifiedAt,
        UUID requestedDoctorId,
        String requestedDoctorName
) {
}
