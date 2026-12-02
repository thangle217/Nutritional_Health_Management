package com.nhom12.nutrition.doctor.dto;

import com.nhom12.nutrition.doctor.AssignmentStatus;
import java.time.Instant;
import java.util.UUID;

public record DoctorPatientSummaryResponse(
        UUID assignmentId,
        UUID patientId,
        Long patientCode,
        String fullName,
        AssignmentStatus status,
        Short activeSlot,
        Instant startedAt
) {
}
