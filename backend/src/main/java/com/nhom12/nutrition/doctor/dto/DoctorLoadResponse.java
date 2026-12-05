package com.nhom12.nutrition.doctor.dto;

import java.util.UUID;

public record DoctorLoadResponse(
        UUID doctorId,
        String fullName,
        String role,
        String specialty,
        String workContact,
        long trackingCount,
        int maxSlots,
        long otherAssignedCount,
        String capacityLabel
) {
}
