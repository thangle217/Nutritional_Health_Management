package com.nhom12.nutrition.user;

import com.nhom12.nutrition.auth.CurrentUser;
import com.nhom12.nutrition.auth.Role;
import com.nhom12.nutrition.auth.UserStatus;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/users")
@PreAuthorize("hasRole('ADMIN')")
public class AdminUserController {

    private final AdminUserService service;

    public AdminUserController(AdminUserService service) {
        this.service = service;
    }

    @GetMapping
    public AdminUserDtos.UserPageResponse listUsers(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) Role role,
            @RequestParam(required = false) UserStatus status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        return service.listUsers(search, role, status, page, size);
    }

    @GetMapping("/summary")
    public AdminUserDtos.AdminUserSummaryResponse summary() {
        return service.summary();
    }

    @PostMapping
    public ResponseEntity<AdminUserDtos.CreateStaffResponse> createStaff(
            @AuthenticationPrincipal CurrentUser actor,
            @Valid @RequestBody AdminUserDtos.CreateStaffRequest request,
            HttpServletRequest httpRequest
    ) {
        var created = service.createStaff(actor, request, httpRequest.getRemoteAddr());
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PatchMapping("/{id}/status")
    public AdminUserDtos.UserSummary updateStatus(
            @AuthenticationPrincipal CurrentUser actor,
            @PathVariable UUID id,
            @Valid @RequestBody AdminUserDtos.UpdateStatusRequest request,
            HttpServletRequest httpRequest
    ) {
        return service.updateStatus(actor, id, request, httpRequest.getRemoteAddr());
    }

    @PatchMapping("/{id}/role")
    public AdminUserDtos.UserSummary updateRole(
            @AuthenticationPrincipal CurrentUser actor,
            @PathVariable UUID id,
            @Valid @RequestBody AdminUserDtos.UpdateRoleRequest request,
            HttpServletRequest httpRequest
    ) {
        return service.updateRole(actor, id, request, httpRequest.getRemoteAddr());
    }

    @PostMapping("/{id}/reset-password")
    public AdminUserDtos.ResetPasswordResponse resetPassword(
            @AuthenticationPrincipal CurrentUser actor,
            @PathVariable UUID id,
            @Valid @RequestBody AdminUserDtos.ResetPasswordRequest request,
            HttpServletRequest httpRequest
    ) {
        return service.resetPassword(actor, id, request, httpRequest.getRemoteAddr());
    }
}
