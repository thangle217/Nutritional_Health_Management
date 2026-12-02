package com.nhom12.nutrition.doctor;

import com.nhom12.nutrition.auth.Role;
import com.nhom12.nutrition.shared.error.BusinessException;
import java.util.Arrays;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

/**
 * Helper tạm thời trích xuất {@link CurrentActor} từ {@link SecurityContextHolder}.
 *
 * <p>Quy ước trong Phase A & test {@code @WithMockUser}: {@code authentication.getName()} là UUID
 * của {@code app_user} và authority mang tiền tố {@code ROLE_}. Sẽ được thay bằng
 * {@code CurrentUser} từ {@code auth/} sau khi Sprint 0 PR #1 merge.
 */
@Component
public class CurrentActorProvider {

    /**
     * Lấy thông tin người dùng hiện tại đã xác thực.
     */
    public CurrentActor requireCurrentActor() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || auth instanceof AnonymousAuthenticationToken) {
            throw new BusinessException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Yêu cầu đăng nhập hợp lệ");
        }
        UUID userId;
        try {
            userId = UUID.fromString(auth.getName());
        } catch (IllegalArgumentException ex) {
            throw new BusinessException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Thông tin định danh người dùng không hợp lệ");
        }
        Role role = resolveRole(auth);
        return new CurrentActor(userId, role);
    }

    /**
     * Yêu cầu người dùng hiện tại phải có một trong các vai trò được phép.
     */
    public CurrentActor requireRole(Role... allowed) {
        CurrentActor actor = requireCurrentActor();
        boolean matched = Arrays.stream(allowed).anyMatch(r -> r == actor.role());
        if (!matched) {
            throw new AccessDeniedException("Bạn không có quyền thực hiện thao tác này");
        }
        return actor;
    }

    private Role resolveRole(Authentication auth) {
        for (GrantedAuthority authority : auth.getAuthorities()) {
            String value = authority.getAuthority();
            if (value != null && value.startsWith("ROLE_")) {
                String roleName = value.substring("ROLE_".length());
                try {
                    return Role.valueOf(roleName);
                } catch (IllegalArgumentException ignored) {
                    // Bỏ qua authority không khớp enum Role
                }
            }
        }
        throw new AccessDeniedException("Tài khoản chưa được gán vai trò hợp lệ");
    }
}
