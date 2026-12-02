package com.nhom12.nutrition.auth;

import java.util.UUID;

public record CurrentUser(UUID userId, Role role, UUID patientId, UUID clinicianId) {
}
