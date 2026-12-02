package com.nhom12.nutrition.doctor.dto;

import com.nhom12.nutrition.doctor.AssignmentStatus;
import java.time.Instant;
import java.util.UUID;

public record AssignmentResponse(
        UUID id,
        UUID patientId,
        UUID doctorId,
        UUID assignedBy,
        AssignmentStatus status,
        Short activeSlot,
        String reason,
        Instant startedAt,
        Instant endedAt,
        UUID conversationId,
        boolean transferred
) {
}
