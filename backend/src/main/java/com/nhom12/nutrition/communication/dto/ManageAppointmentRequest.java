package com.nhom12.nutrition.communication.dto;

import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.util.UUID;

public record ManageAppointmentRequest(
        @NotNull(message = "action không được để trống") AppointmentAction action,
        Instant confirmedStart,
        Instant confirmedEnd,
        UUID confirmedDoctorId,
        String response
) {
    public enum AppointmentAction {
        CONFIRMED,
        NEEDS_INFORMATION,
        DECLINED,
        COMPLETED,
        NO_SHOW
    }
}
