package com.nhom12.nutrition.doctor.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;
import java.util.UUID;

public record CreateTrackingPauseRequest(
        @NotNull(message = "startDate không được để trống") LocalDate startDate,
        @NotNull(message = "endDate không được để trống") LocalDate endDate,
        @NotBlank(message = "reason không được để trống") String reason,
        UUID patientId
) {
}
