package com.nhom12.nutrition.intake.dto;

import java.util.UUID;

public record DoctorOptionResponse(
        UUID doctorId,
        String fullName,
        String specialty
) {
}
