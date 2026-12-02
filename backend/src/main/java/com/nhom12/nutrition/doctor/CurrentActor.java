package com.nhom12.nutrition.doctor;

import com.nhom12.nutrition.auth.Role;
import java.util.UUID;

/**
 * Thông tin người dùng hiện tại trích xuất từ SecurityContext.
 *
 * <p>Helper tạm thời cho Phase A; sẽ được thay thế bằng {@code CurrentUser} từ package {@code auth}
 * sau khi PR #1 (Sprint 0 Auth/JWT) được merge lên {@code main}.
 */
public record CurrentActor(UUID userId, Role role) {
}
