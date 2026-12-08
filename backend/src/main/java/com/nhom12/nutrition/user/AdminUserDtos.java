package com.nhom12.nutrition.user;

import com.nhom12.nutrition.auth.Role;
import com.nhom12.nutrition.auth.UserStatus;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class AdminUserDtos {

    private AdminUserDtos() {
    }

    public record ClinicianInfo(
            String specialty,
            String qualifications,
            String experience,
            String academicTitle,
            String workContact,
            int activeTrackingCases
    ) {
    }

    public record UserSummary(
            UUID id,
            Role role,
            String fullName,
            String email,
            String phone,
            UserStatus status,
            boolean emailVerified,
            boolean phoneVerified,
            int failedLoginCount,
            Instant lockedUntil,
            Instant lastLoginAt,
            Instant createdAt,
            Long patientCode,
            String formattedPatientCode,
            ClinicianInfo clinician
    ) {
    }

    public record UserPageResponse(
            List<UserSummary> items,
            int page,
            int size,
            long totalItems,
            int totalPages
    ) {
    }

    public record AdminUserSummaryResponse(
            long totalUsers,
            long activeUsers,
            long pendingApprovalUsers,
            long lockedOrSuspendedUsers,
            long closedUsers,
            long adminCount,
            long activeAdminCount,
            long headDoctorCount,
            long doctorCount,
            long patientCount,
            long activeTrackingAssignments
    ) {
    }

    public record CreateStaffRequest(
            @NotBlank(message = "Họ và tên không được để trống.")
            @Size(max = 120, message = "Họ và tên tối đa 120 ký tự.")
            String fullName,

            @NotBlank(message = "Email không được để trống.")
            @Email(message = "Email không đúng định dạng.")
            @Size(max = 254, message = "Email tối đa 254 ký tự.")
            String email,

            @NotBlank(message = "Số điện thoại không được để trống.")
            @Pattern(regexp = "\\+[1-9][0-9]{7,14}", message = "Số điện thoại phải theo định dạng E.164 (VD: +84901234567).")
            String phone,

            @NotNull(message = "Vui lòng chọn vai trò nhân sự.")
            Role role,

            UserStatus initialStatus,

            @Size(max = 120, message = "Chuyên khoa tối đa 120 ký tự.")
            String specialty,

            @Size(max = 120, message = "Bằng cấp tối đa 120 ký tự.")
            String qualifications,

            @Size(max = 120, message = "Kinh nghiệm tối đa 120 ký tự.")
            String experience,

            @Size(max = 120, message = "Chức danh tối đa 120 ký tự.")
            String academicTitle,

            @Size(max = 120, message = "Liên hệ công việc tối đa 120 ký tự.")
            String workContact,

            @Size(max = 500, message = "Lý do tối đa 500 ký tự.")
            String reason
    ) {
    }

    public record CreateStaffResponse(
            UserSummary user,
            String temporaryPassword
    ) {
    }

    public record UpdateStatusRequest(
            @NotNull(message = "Vui lòng chọn trạng thái mới.")
            UserStatus status,

            @NotBlank(message = "Bắt buộc nhập lý do thay đổi trạng thái.")
            @Size(min = 3, max = 500, message = "Lý do phải từ 3 đến 500 ký tự.")
            String reason
    ) {
    }

    public record UpdateRoleRequest(
            @NotNull(message = "Vui lòng chọn vai trò mới.")
            Role role,

            @NotBlank(message = "Bắt buộc nhập lý do đổi vai trò.")
            @Size(min = 3, max = 500, message = "Lý do phải từ 3 đến 500 ký tự.")
            String reason,

            @Size(max = 120, message = "Chuyên khoa tối đa 120 ký tự.")
            String specialty,

            @Size(max = 120, message = "Bằng cấp tối đa 120 ký tự.")
            String qualifications,

            @Size(max = 120, message = "Kinh nghiệm tối đa 120 ký tự.")
            String experience,

            @Size(max = 120, message = "Chức danh tối đa 120 ký tự.")
            String academicTitle,

            @Size(max = 120, message = "Liên hệ công việc tối đa 120 ký tự.")
            String workContact
    ) {
    }

    public record ResetPasswordRequest(
            @NotBlank(message = "Bắt buộc nhập lý do đặt lại mật khẩu.")
            @Size(min = 3, max = 500, message = "Lý do phải từ 3 đến 500 ký tự.")
            String reason
    ) {
    }

    public record ResetPasswordResponse(
            UUID userId,
            String email,
            String temporaryPassword
    ) {
    }
}
