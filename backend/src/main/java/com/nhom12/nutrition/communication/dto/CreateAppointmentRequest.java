package com.nhom12.nutrition.communication.dto;

import com.nhom12.nutrition.communication.AppointmentRequestType;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;

public record CreateAppointmentRequest(
        @NotNull(message = "requestType không được để trống") AppointmentRequestType requestType,
        Instant preferredStart,
        Instant preferredEnd,
        String patientReason
) {
}
