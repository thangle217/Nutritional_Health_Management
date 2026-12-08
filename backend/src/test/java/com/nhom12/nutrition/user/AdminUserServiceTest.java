package com.nhom12.nutrition.user;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.nhom12.nutrition.auth.CurrentUser;
import com.nhom12.nutrition.auth.Role;
import com.nhom12.nutrition.auth.UserStatus;
import com.nhom12.nutrition.shared.error.BusinessException;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

class AdminUserServiceTest {

    private static final UUID ADMIN_ID = UUID.fromString("10000000-0000-4000-8000-000000000001");
    private static final UUID DOCTOR_ID = UUID.fromString("10000000-0000-4000-8000-000000000003");
    private static final UUID PATIENT_ID = UUID.fromString("10000000-0000-4000-8000-000000000005");

    private AdminUserStore store;
    private PasswordEncoder encoder;
    private AdminUserService service;
    private CurrentUser admin;

    @BeforeEach
    void setUp() {
        store = mock(AdminUserStore.class);
        encoder = new BCryptPasswordEncoder();
        service = new AdminUserService(store, encoder, new ObjectMapper());
        admin = new CurrentUser(ADMIN_ID, Role.ADMIN, null, null);
    }

    @Test
    void createDoctorStaffCreatesClinicianAndAuditEventWithoutLeakingPassword() {
        when(store.existsByEmail("bacsi.moi@nhom12.local")).thenReturn(false);
        when(store.findSummaryById(any(UUID.class))).thenAnswer(inv -> {
            UUID id = inv.getArgument(0);
            return Optional.of(summary(id, Role.DOCTOR, UserStatus.ACTIVE, true));
        });

        var result = service.createStaff(
                admin,
                new AdminUserDtos.CreateStaffRequest(
                        "BS. Nguyễn Minh Quân",
                        "BacSi.Moi@nhom12.local",
                        "+84909998877",
                        Role.DOCTOR,
                        UserStatus.ACTIVE,
                        "Dinh dưỡng lâm sàng",
                        "BSCKI",
                        "5 năm",
                        "Bác sĩ điều trị",
                        "028-3800-1010",
                        "Tuyển dụng tháng 12"
                ),
                "127.0.0.1"
        );

        assertThat(result.temporaryPassword()).hasSize(12);
        assertThat(result.user().role()).isEqualTo(Role.DOCTOR);
        verify(store).insertStaffUser(
                eq(result.user().id()),
                eq(Role.DOCTOR),
                eq("BS. Nguyễn Minh Quân"),
                eq("bacsi.moi@nhom12.local"),
                eq("+84909998877"),
                anyString(),
                eq(UserStatus.ACTIVE)
        );
        verify(store).upsertClinician(
                eq(result.user().id()),
                eq(Role.DOCTOR),
                eq("Dinh dưỡng lâm sàng"),
                eq("BSCKI"),
                eq("5 năm"),
                eq("Bác sĩ điều trị"),
                eq("028-3800-1010")
        );
        verify(store).insertAuditEvent(
                eq(ADMIN_ID),
                eq("ADMIN_USER_CREATED"),
                eq(result.user().id()),
                isNull(),
                eq("Tuyển dụng tháng 12"),
                eq("127.0.0.1"),
                anyString()
        );
    }

    @Test
    void createStaffRejectsPatientRoleAndDuplicateEmail() {
        assertThatThrownBy(() -> service.createStaff(
                admin,
                new AdminUserDtos.CreateStaffRequest(
                        "BN Test", "bn@nhom12.local", "+84909998800", Role.PATIENT,
                        UserStatus.ACTIVE, null, null, null, null, null, null
                ),
                "127.0.0.1"
        ))
                .isInstanceOf(BusinessException.class)
                .extracting("status", "code")
                .containsExactly(HttpStatus.BAD_REQUEST, "INVALID_STAFF_ROLE");

        when(store.existsByEmail("dup@nhom12.local")).thenReturn(true);
        assertThatThrownBy(() -> service.createStaff(
                admin,
                new AdminUserDtos.CreateStaffRequest(
                        "BS Dup", "dup@nhom12.local", "+84909998801", Role.DOCTOR,
                        UserStatus.ACTIVE, null, null, null, null, null, null
                ),
                "127.0.0.1"
        ))
                .isInstanceOf(BusinessException.class)
                .extracting("status", "code")
                .containsExactly(HttpStatus.CONFLICT, "EMAIL_ALREADY_EXISTS");
    }

    @Test
    void updateStatusBlocksSelfLockAndLastActiveAdminAndUnverifiedPatient() {
        when(store.lockUserById(ADMIN_ID)).thenReturn(Optional.of(
                new AdminUserStore.LockedUser(ADMIN_ID, Role.ADMIN, "Admin", "admin@nhom12.local", "+84901000001", UserStatus.ACTIVE, true)
        ));
        assertThatThrownBy(() -> service.updateStatus(
                admin, ADMIN_ID, new AdminUserDtos.UpdateStatusRequest(UserStatus.LOCKED, "Tự khóa"), "127.0.0.1"
        ))
                .isInstanceOf(BusinessException.class)
                .extracting("status", "code")
                .containsExactly(HttpStatus.CONFLICT, "SELF_ACTION_FORBIDDEN");

        UUID otherAdmin = UUID.randomUUID();
        when(store.lockUserById(otherAdmin)).thenReturn(Optional.of(
                new AdminUserStore.LockedUser(otherAdmin, Role.ADMIN, "Admin 2", "admin2@nhom12.local", "+84901000009", UserStatus.ACTIVE, true)
        ));
        when(store.countOtherActiveAdmins(otherAdmin)).thenReturn(0L);
        assertThatThrownBy(() -> service.updateStatus(
                admin, otherAdmin, new AdminUserDtos.UpdateStatusRequest(UserStatus.SUSPENDED, "Tạm ngưng"), "127.0.0.1"
        ))
                .isInstanceOf(BusinessException.class)
                .extracting("status", "code")
                .containsExactly(HttpStatus.CONFLICT, "LAST_ADMIN_PROTECTED");

        when(store.lockUserById(PATIENT_ID)).thenReturn(Optional.of(
                new AdminUserStore.LockedUser(PATIENT_ID, Role.PATIENT, "BN Mới", "bn.new@nhom12.local", "+84901000010", UserStatus.PENDING_APPROVAL, false)
        ));
        assertThatThrownBy(() -> service.updateStatus(
                admin, PATIENT_ID, new AdminUserDtos.UpdateStatusRequest(UserStatus.ACTIVE, "Duyệt sớm"), "127.0.0.1"
        ))
                .isInstanceOf(BusinessException.class)
                .extracting("status", "code")
                .containsExactly(HttpStatus.CONFLICT, "EMAIL_NOT_VERIFIED");

        verify(store, never()).updateUserStatus(any(), any(), anyBoolean());
    }

    @Test
    void updateStatusLocksDoctorRevokesSessionsAndAudits() {
        when(store.lockUserById(DOCTOR_ID)).thenReturn(Optional.of(
                new AdminUserStore.LockedUser(DOCTOR_ID, Role.DOCTOR, "BS Lan Anh", "bacsi1@nhom12.local", "+84901000003", UserStatus.ACTIVE, true)
        ));
        when(store.findSummaryById(DOCTOR_ID)).thenReturn(Optional.of(summary(DOCTOR_ID, Role.DOCTOR, UserStatus.LOCKED, true)));

        var updated = service.updateStatus(
                admin, DOCTOR_ID, new AdminUserDtos.UpdateStatusRequest(UserStatus.LOCKED, "Tạm khóa do nghỉ phép dài hạn"), "127.0.0.1"
        );

        assertThat(updated.status()).isEqualTo(UserStatus.LOCKED);
        verify(store).updateUserStatus(DOCTOR_ID, UserStatus.LOCKED, false);
        verify(store).revokeAllSessions(DOCTOR_ID);
        verify(store).insertAuditEvent(
                eq(ADMIN_ID), eq("ADMIN_USER_STATUS_CHANGED"), eq(DOCTOR_ID), isNull(),
                eq("Tạm khóa do nghỉ phép dài hạn"), eq("127.0.0.1"), anyString()
        );
    }

    @Test
    void updateRoleCascadesClinicianRevokesSessionsAndBlocksInvalidTransitions() {
        when(store.lockUserById(DOCTOR_ID)).thenReturn(Optional.of(
                new AdminUserStore.LockedUser(DOCTOR_ID, Role.DOCTOR, "BS Lan Anh", "bacsi1@nhom12.local", "+84901000003", UserStatus.ACTIVE, true)
        ));
        when(store.findSummaryById(DOCTOR_ID)).thenReturn(Optional.of(summary(DOCTOR_ID, Role.HEAD_DOCTOR, UserStatus.ACTIVE, true)));

        var promoted = service.updateRole(
                admin,
                DOCTOR_ID,
                new AdminUserDtos.UpdateRoleRequest(Role.HEAD_DOCTOR, "Bổ nhiệm Trưởng khoa", null, null, null, null, null),
                "127.0.0.1"
        );

        assertThat(promoted.role()).isEqualTo(Role.HEAD_DOCTOR);
        verify(store).updateUserRole(DOCTOR_ID, Role.HEAD_DOCTOR);
        verify(store).upsertClinician(DOCTOR_ID, Role.HEAD_DOCTOR, null, null, null, null, null);
        verify(store).revokeAllSessions(DOCTOR_ID);
        verify(store).insertAuditEvent(
                eq(ADMIN_ID), eq("ADMIN_USER_ROLE_CHANGED"), eq(DOCTOR_ID), isNull(),
                eq("Bổ nhiệm Trưởng khoa"), eq("127.0.0.1"), anyString()
        );

        when(store.lockUserById(PATIENT_ID)).thenReturn(Optional.of(
                new AdminUserStore.LockedUser(PATIENT_ID, Role.PATIENT, "BN An", "benhnhan1@nhom12.local", "+84901000005", UserStatus.ACTIVE, true)
        ));
        assertThatThrownBy(() -> service.updateRole(
                admin,
                PATIENT_ID,
                new AdminUserDtos.UpdateRoleRequest(Role.DOCTOR, "Đổi sai", null, null, null, null, null),
                "127.0.0.1"
        ))
                .isInstanceOf(BusinessException.class)
                .extracting("status", "code")
                .containsExactly(HttpStatus.BAD_REQUEST, "INVALID_ROLE_TRANSITION");

        when(store.countActiveAssignmentsForClinician(DOCTOR_ID)).thenReturn(2);
        assertThatThrownBy(() -> service.updateRole(
                admin,
                DOCTOR_ID,
                new AdminUserDtos.UpdateRoleRequest(Role.ADMIN, "Chuyển sang Admin", null, null, null, null, null),
                "127.0.0.1"
        ))
                .isInstanceOf(BusinessException.class)
                .extracting("status", "code")
                .containsExactly(HttpStatus.CONFLICT, "CLINICIAN_HAS_ACTIVE_CASES");
    }

    @Test
    void resetPasswordRotatesPasswordRevokesSessionsAndBlocksSelfReset() {
        when(store.lockUserById(ADMIN_ID)).thenReturn(Optional.of(
                new AdminUserStore.LockedUser(ADMIN_ID, Role.ADMIN, "Admin", "admin@nhom12.local", "+84901000001", UserStatus.ACTIVE, true)
        ));
        assertThatThrownBy(() -> service.resetPassword(
                admin, ADMIN_ID, new AdminUserDtos.ResetPasswordRequest("Tự reset"), "127.0.0.1"
        ))
                .isInstanceOf(BusinessException.class)
                .extracting("status", "code")
                .containsExactly(HttpStatus.CONFLICT, "SELF_ACTION_FORBIDDEN");

        when(store.lockUserById(DOCTOR_ID)).thenReturn(Optional.of(
                new AdminUserStore.LockedUser(DOCTOR_ID, Role.DOCTOR, "BS Lan Anh", "bacsi1@nhom12.local", "+84901000003", UserStatus.ACTIVE, true)
        ));
        var reset = service.resetPassword(
                admin, DOCTOR_ID, new AdminUserDtos.ResetPasswordRequest("Nhân sự quên mật khẩu"), "127.0.0.1"
        );
        assertThat(reset.email()).isEqualTo("bacsi1@nhom12.local");
        assertThat(reset.temporaryPassword()).hasSize(12);
        verify(store).updatePasswordHash(eq(DOCTOR_ID), anyString());
        verify(store).revokeAllSessions(DOCTOR_ID);
        verify(store).insertAuditEvent(
                eq(ADMIN_ID), eq("ADMIN_USER_PASSWORD_RESET"), eq(DOCTOR_ID), isNull(),
                eq("Nhân sự quên mật khẩu"), eq("127.0.0.1"), anyString()
        );
    }

    private static AdminUserDtos.UserSummary summary(UUID id, Role role, UserStatus status, boolean clinician) {
        return new AdminUserDtos.UserSummary(
                id,
                role,
                "Test User",
                "user@nhom12.local",
                "+84901234567",
                status,
                true,
                true,
                0,
                null,
                null,
                Instant.now(),
                null,
                null,
                clinician ? new AdminUserDtos.ClinicianInfo("Dinh dưỡng lâm sàng", "BSCKI", "5 năm", "Bác sĩ", "028-3800", 0) : null
        );
    }
}
