package com.nhom12.nutrition.doctor.dto;

import jakarta.validation.constraints.NotNull;
import java.util.UUID;

public record AssignDoctorRequest(
        @NotNull(message = "patientId không được để trống") UUID patientId,
        @NotNull(message = "doctorId không được để trống") UUID doctorId,
        String reason
) {
}
