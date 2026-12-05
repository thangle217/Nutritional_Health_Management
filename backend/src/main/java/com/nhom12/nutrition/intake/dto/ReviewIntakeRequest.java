package com.nhom12.nutrition.intake.dto;

import jakarta.validation.constraints.NotNull;

public record ReviewIntakeRequest(
        @NotNull(message = "decision không được để trống") IntakeDecision decision,
        String response
) {
    public enum IntakeDecision {
        VERIFIED,
        NEEDS_INFORMATION,
        DECLINED
    }
}
