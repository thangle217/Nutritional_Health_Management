package com.nhom12.nutrition.user;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.nhom12.nutrition.auth.CurrentUser;
import com.nhom12.nutrition.auth.Role;
import com.nhom12.nutrition.auth.UserStatus;
import com.nhom12.nutrition.shared.error.BusinessException;
import java.net.InetAddress;
import java.security.SecureRandom;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AdminUserService {

    private static final int MAX_PAGE_SIZE = 100;
    private static final String UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    private static final String LOWER = "abcdefghijkmnopqrstuvwxyz";
    private static final String DIGITS = "23456789";
    private static final String SYMBOLS = "@#$%!&*";
    private static final String ALL_CHARS = UPPER + LOWER + DIGITS + SYMBOLS;

    private final AdminUserStore store;
    private final PasswordEncoder passwordEncoder;
    private final ObjectMapper objectMapper;
    private final SecureRandom random = new SecureRandom();

    public AdminUserService(AdminUserStore store, PasswordEncoder passwordEncoder, ObjectMapper objectMapper) {
        this.store = store;
        this.passwordEncoder = passwordEncoder;
        this.objectMapper = objectMapper;
    }

    @Transactional(readOnly = true)
    public AdminUserDtos.UserPageResponse listUsers(String search, Role role, UserStatus status, int page, int size) {
        int safePage = Math.max(0, page);
        int safeSize = Math.min(MAX_PAGE_SIZE, Math.max(1, size));
        long totalItems = store.countUsers(search, role, status);
        List<AdminUserDtos.UserSummary> items = totalItems == 0
                ? List.of()
                : store.listUsers(search, role, status, safeSize, safePage * safeSize);
        int totalPages = totalItems == 0 ? 0 : (int) Math.ceil((double) totalItems / safeSize);
        return new AdminUserDtos.UserPageResponse(items, safePage, safeSize, totalItems, totalPages);
    }

    @Transactional(readOnly = true)
    public AdminUserDtos.AdminUserSummaryResponse summary() {
        return store.summary();
    }

    @Transactional
    public AdminUserDtos.CreateStaffResponse createStaff(
            CurrentUser actor,
            AdminUserDtos.CreateStaffRequest request,
            String sourceIp
    ) {
        requireAdmin(actor);
        if (request.role() == Role.PATIENT) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "INVALID_STAFF_ROLE",
                    "Chỉ tạo được tài khoản nhân sự (Bác sĩ, Trưởng khoa hoặc Quản trị viên)."
            );
        }

        UserStatus initialStatus = request.initialStatus() == null ? UserStatus.ACTIVE : request.initialStatus();
        if (initialStatus != UserStatus.ACTIVE && initialStatus != UserStatus.PENDING_APPROVAL) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "INVALID_INITIAL_STATUS",
                    "Trạng thái khởi tạo chỉ hỗ trợ ACTIVE hoặc PENDING_APPROVAL."
            );
        }

        String normalizedEmail = request.email().trim().toLowerCase(Locale.ROOT);
        if (store.existsByEmail(normalizedEmail)) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "EMAIL_ALREADY_EXISTS",
                    "Email này đã được sử dụng cho một tài khoản khác."
            );
        }

        UUID newUserId = UUID.randomUUID();
        String tempPassword = generateTemporaryPassword();
        String passwordHash = passwordEncoder.encode(tempPassword);

        store.insertStaffUser(
                newUserId,
                request.role(),
                request.fullName().trim(),
                normalizedEmail,
                request.phone().trim(),
                passwordHash,
                initialStatus
        );

        boolean clinicianCreated = false;
        if (isClinicianRole(request.role())) {
            store.upsertClinician(
                    newUserId,
                    request.role(),
                    normalizeBlank(request.specialty()),
                    normalizeBlank(request.qualifications()),
                    normalizeBlank(request.experience()),
                    normalizeBlank(request.academicTitle()),
                    normalizeBlank(request.workContact())
            );
            clinicianCreated = true;
        }

        String auditReason = normalizeBlank(request.reason());
        if (auditReason == null) {
            auditReason = "Tạo tài khoản nhân sự mới";
        }

        Map<String, Object> metadata = new LinkedHashMap<>();
        metadata.put("email", normalizedEmail);
        metadata.put("role", request.role().name());
        metadata.put("status", initialStatus.name());
        metadata.put("clinicianCreated", clinicianCreated);
        store.insertAuditEvent(
                actor.userId(),
                "ADMIN_USER_CREATED",
                newUserId,
                null,
                auditReason,
                normalizeIp(sourceIp),
                toJson(metadata)
        );

        AdminUserDtos.UserSummary created = store.findSummaryById(newUserId)
                .orElseThrow(() -> new BusinessException(HttpStatus.INTERNAL_SERVER_ERROR, "USER_LOAD_FAILED", "Không tải được tài khoản vừa tạo."));
        return new AdminUserDtos.CreateStaffResponse(created, tempPassword);
    }

    @Transactional
    public AdminUserDtos.UserSummary updateStatus(
            CurrentUser actor,
            UUID targetUserId,
            AdminUserDtos.UpdateStatusRequest request,
            String sourceIp
    ) {
        requireAdmin(actor);
        var target = store.lockUserById(targetUserId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "Không tìm thấy tài khoản người dùng."));

        String reason = request.reason().trim();
        UserStatus nextStatus = request.status();

        if (actor.userId().equals(targetUserId) && nextStatus != UserStatus.ACTIVE) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "SELF_ACTION_FORBIDDEN",
                    "Quản trị viên không thể tự khóa, tạm ngưng hoặc đóng tài khoản của chính mình."
            );
        }

        if (target.role() == Role.ADMIN && target.status() == UserStatus.ACTIVE && nextStatus != UserStatus.ACTIVE) {
            if (store.countOtherActiveAdmins(targetUserId) == 0) {
                throw new BusinessException(
                        HttpStatus.CONFLICT,
                        "LAST_ADMIN_PROTECTED",
                        "Không thể khóa hoặc vô hiệu hóa Quản trị viên đang hoạt động cuối cùng của hệ thống."
                );
            }
        }

        if (target.role() == Role.PATIENT && nextStatus == UserStatus.ACTIVE && !target.emailVerified()) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "EMAIL_NOT_VERIFIED",
                    "Bệnh nhân chưa xác minh email nên chưa thể chuyển sang trạng thái hoạt động."
            );
        }

        if (target.status() == nextStatus) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "STATUS_UNCHANGED",
                    "Tài khoản đang ở trạng thái này."
            );
        }

        boolean resetLockout = nextStatus == UserStatus.ACTIVE;
        store.updateUserStatus(targetUserId, nextStatus, resetLockout);

        if (nextStatus == UserStatus.SUSPENDED || nextStatus == UserStatus.LOCKED || nextStatus == UserStatus.CLOSED) {
            store.revokeAllSessions(targetUserId);
        }

        Map<String, Object> metadata = new LinkedHashMap<>();
        metadata.put("role", target.role().name());
        metadata.put("previousStatus", target.status().name());
        metadata.put("newStatus", nextStatus.name());
        store.insertAuditEvent(
                actor.userId(),
                "ADMIN_USER_STATUS_CHANGED",
                targetUserId,
                target.role() == Role.PATIENT ? targetUserId : null,
                reason,
                normalizeIp(sourceIp),
                toJson(metadata)
        );

        return store.findSummaryById(targetUserId).orElseThrow();
    }

    @Transactional
    public AdminUserDtos.UserSummary updateRole(
            CurrentUser actor,
            UUID targetUserId,
            AdminUserDtos.UpdateRoleRequest request,
            String sourceIp
    ) {
        requireAdmin(actor);
        var target = store.lockUserById(targetUserId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "Không tìm thấy tài khoản người dùng."));

        String reason = request.reason().trim();
        Role nextRole = request.role();

        if (actor.userId().equals(targetUserId)) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "SELF_ACTION_FORBIDDEN",
                    "Quản trị viên không thể tự thay đổi vai trò của chính mình."
            );
        }

        if (target.role() == Role.PATIENT || nextRole == Role.PATIENT) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "INVALID_ROLE_TRANSITION",
                    "Không thể chuyển đổi vai trò qua lại với tài khoản Bệnh nhân."
            );
        }

        if (target.role() == nextRole) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "ROLE_UNCHANGED",
                    "Tài khoản hiện đã ở vai trò này."
            );
        }

        if (target.role() == Role.ADMIN && target.status() == UserStatus.ACTIVE) {
            if (store.countOtherActiveAdmins(targetUserId) == 0) {
                throw new BusinessException(
                        HttpStatus.CONFLICT,
                        "LAST_ADMIN_PROTECTED",
                        "Không thể hạ vai trò của Quản trị viên đang hoạt động cuối cùng của hệ thống."
                );
            }
        }

        boolean clinicianSynced = false;
        if (isClinicianRole(target.role()) && isClinicianRole(nextRole)) {
            // Foreign key clinician(id, role) -> app_user(id, role) ON UPDATE CASCADE
            // automatically syncs clinician.role inside the same transaction.
            store.updateUserRole(targetUserId, nextRole);
            store.upsertClinician(
                    targetUserId,
                    nextRole,
                    normalizeBlank(request.specialty()),
                    normalizeBlank(request.qualifications()),
                    normalizeBlank(request.experience()),
                    normalizeBlank(request.academicTitle()),
                    normalizeBlank(request.workContact())
            );
            clinicianSynced = true;
        } else if (target.role() == Role.ADMIN && isClinicianRole(nextRole)) {
            store.updateUserRole(targetUserId, nextRole);
            store.upsertClinician(
                    targetUserId,
                    nextRole,
                    normalizeBlank(request.specialty()),
                    normalizeBlank(request.qualifications()),
                    normalizeBlank(request.experience()),
                    normalizeBlank(request.academicTitle()),
                    normalizeBlank(request.workContact())
            );
            clinicianSynced = true;
        } else if (isClinicianRole(target.role()) && nextRole == Role.ADMIN) {
            if (store.countActiveAssignmentsForClinician(targetUserId) > 0) {
                throw new BusinessException(
                        HttpStatus.CONFLICT,
                        "CLINICIAN_HAS_ACTIVE_CASES",
                        "Bác sĩ đang có ca theo dõi hoạt động, cần điều chuyển ca trước khi đổi sang vai trò Quản trị viên."
                );
            }
            try {
                store.deleteClinician(targetUserId);
                store.updateUserRole(targetUserId, nextRole);
            } catch (DataIntegrityViolationException ex) {
                throw new BusinessException(
                        HttpStatus.CONFLICT,
                        "CLINICIAN_HAS_CLINICAL_HISTORY",
                        "Tài khoản bác sĩ đã phát sinh hồ sơ lâm sàng liên kết nên chỉ hỗ trợ chuyển đổi giữa Bác sĩ và Trưởng khoa."
                );
            }
        }

        store.revokeAllSessions(targetUserId);

        Map<String, Object> metadata = new LinkedHashMap<>();
        metadata.put("previousRole", target.role().name());
        metadata.put("newRole", nextRole.name());
        metadata.put("clinicianSynced", clinicianSynced);
        store.insertAuditEvent(
                actor.userId(),
                "ADMIN_USER_ROLE_CHANGED",
                targetUserId,
                null,
                reason,
                normalizeIp(sourceIp),
                toJson(metadata)
        );

        return store.findSummaryById(targetUserId).orElseThrow();
    }

    @Transactional
    public AdminUserDtos.ResetPasswordResponse resetPassword(
            CurrentUser actor,
            UUID targetUserId,
            AdminUserDtos.ResetPasswordRequest request,
            String sourceIp
    ) {
        requireAdmin(actor);
        var target = store.lockUserById(targetUserId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "Không tìm thấy tài khoản người dùng."));

        if (actor.userId().equals(targetUserId)) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "SELF_ACTION_FORBIDDEN",
                    "Không thể tự đặt lại mật khẩu từ màn hình quản trị; vui lòng dùng tính năng Đổi mật khẩu."
            );
        }

        String tempPassword = generateTemporaryPassword();
        store.updatePasswordHash(targetUserId, passwordEncoder.encode(tempPassword));
        store.revokeAllSessions(targetUserId);

        Map<String, Object> metadata = new LinkedHashMap<>();
        metadata.put("role", target.role().name());
        metadata.put("sessionsRevoked", true);
        store.insertAuditEvent(
                actor.userId(),
                "ADMIN_USER_PASSWORD_RESET",
                targetUserId,
                target.role() == Role.PATIENT ? targetUserId : null,
                request.reason().trim(),
                normalizeIp(sourceIp),
                toJson(metadata)
        );

        return new AdminUserDtos.ResetPasswordResponse(target.id(), target.email(), tempPassword);
    }

    private void requireAdmin(CurrentUser actor) {
        if (actor == null || actor.role() != Role.ADMIN) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Chỉ Quản trị viên mới có quyền thực hiện thao tác này.");
        }
    }

    private static boolean isClinicianRole(Role role) {
        return role == Role.DOCTOR || role == Role.HEAD_DOCTOR;
    }

    private static String normalizeBlank(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private String generateTemporaryPassword() {
        char[] chars = new char[12];
        chars[0] = UPPER.charAt(random.nextInt(UPPER.length()));
        chars[1] = LOWER.charAt(random.nextInt(LOWER.length()));
        chars[2] = DIGITS.charAt(random.nextInt(DIGITS.length()));
        chars[3] = SYMBOLS.charAt(random.nextInt(SYMBOLS.length()));
        for (int i = 4; i < chars.length; i++) {
            chars[i] = ALL_CHARS.charAt(random.nextInt(ALL_CHARS.length()));
        }
        for (int i = chars.length - 1; i > 0; i--) {
            int j = random.nextInt(i + 1);
            char tmp = chars[i];
            chars[i] = chars[j];
            chars[j] = tmp;
        }
        return new String(chars);
    }

    private static String normalizeIp(String rawIp) {
        if (rawIp == null || rawIp.isBlank()) {
            return null;
        }
        String candidate = rawIp.trim();
        if (candidate.contains(",")) {
            candidate = candidate.split(",")[0].trim();
        }
        try {
            return InetAddress.getByName(candidate).getHostAddress();
        } catch (Exception ignored) {
            return null;
        }
    }

    private String toJson(Map<String, Object> metadata) {
        try {
            return objectMapper.writeValueAsString(metadata);
        } catch (JsonProcessingException ex) {
            return "{}";
        }
    }
}
