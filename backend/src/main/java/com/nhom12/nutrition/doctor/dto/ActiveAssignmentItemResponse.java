package com.nhom12.nutrition.doctor.dto;

import com.nhom12.nutrition.doctor.AssignmentStatus;
import java.time.Instant;
import java.util.UUID;

public record ActiveAssignmentItemResponse(
        UUID assignmentId,
        UUID patientId,
        Long patientCode,
        String patientFullName,
        UUID doctorId,
        String doctorFullName,
        AssignmentStatus status,
        Short activeSlot,
        Instant startedAt
) {
}
