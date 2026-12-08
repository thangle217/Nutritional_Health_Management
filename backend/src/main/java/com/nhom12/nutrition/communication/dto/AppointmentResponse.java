package com.nhom12.nutrition.communication.dto;

import com.nhom12.nutrition.communication.AppointmentRequestType;
import com.nhom12.nutrition.communication.AppointmentStatus;
import java.time.Instant;
import java.util.UUID;

public record AppointmentResponse(
        UUID id,
        UUID patientId,
        Long patientCode,
        String patientFullName,
        String patientVerifiedPhone,
        UUID assignmentId,
        AppointmentRequestType requestType,
        Instant preferredStart,
        Instant preferredEnd,
        String patientReason,
        Instant confirmedStart,
        Instant confirmedEnd,
        UUID confirmedDoctorId,
        String confirmedDoctorName,
        String doctorWorkContact,
        AppointmentStatus status,
        String response,
        Instant createdAt
) {
}
