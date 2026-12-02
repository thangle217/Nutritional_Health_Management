package com.nhom12.nutrition.doctor.dto;

import java.util.UUID;

public record DoctorDashboardResponse(
        UUID doctorId,
        long trackingCount,
        int maxSlots,
        long otherAssignedCount,
        String capacityLabel
) {
}
