package com.nhom12.nutrition.intake.dto;

import jakarta.validation.constraints.NotNull;
import java.util.UUID;

public record CreateIntakeRequest(
        @NotNull(message = "previouslyExaminedHere không được để trống") Boolean previouslyExaminedHere,
        UUID requestedDoctorId,
        String facilityVisitRef,
        String declarationNotes,
        boolean submitNow
) {
}
