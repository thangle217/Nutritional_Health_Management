package com.nhom12.nutrition.doctor.dto;

import jakarta.validation.constraints.NotNull;

public record TrackingPauseDecisionRequest(
        @NotNull(message = "decision không được để trống") PauseDecision decision,
        String reviewNote
) {
    public enum PauseDecision {
        APPROVED,
        REJECTED
    }
}
