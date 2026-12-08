package com.nhom12.nutrition.communication.dto;

import java.util.UUID;

public record SpecialistDirectoryItemResponse(
        UUID doctorId,
        String fullName,
        String role,
        String specialty,
        String qualifications,
        String experience,
        String academicTitle,
        String workContact
) {
}
