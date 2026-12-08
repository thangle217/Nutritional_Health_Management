package com.nhom12.nutrition.doctor.dto;

import com.nhom12.nutrition.doctor.TrackingPauseStatus;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record TrackingPauseResponse(
        UUID id,
        UUID patientId,
        Long patientCode,
        String patientFullName,
        UUID assignmentId,
        UUID doctorId,
        String doctorFullName,
        LocalDate startDate,
        LocalDate endDate,
        String reason,
        UUID requestedBy,
        Instant requestedAt,
        TrackingPauseStatus status,
        UUID reviewedBy,
        Instant reviewedAt,
        String reviewNote
) {
}
