package com.nhom12.nutrition.patient;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class PatientProfileDtos {

    private PatientProfileDtos() {
    }

    public record CatalogItem(UUID id, String name) {
    }

    public record DeclarationSummary(
            UUID id,
            String kind,
            UUID conditionId,
            String conditionName,
            UUID allergenId,
            String allergenName,
            String patientDescription,
            String status,
            String severity,
            Instant submittedAt
    ) {
    }

    public record ProfileResponse(
            UUID userId,
            UUID patientId,
            Long patientCode,
            String formattedPatientCode,
            LocalDate joinedOn,
            String fullName,
            String email,
            String phone,
            boolean emailVerified,
            Instant emailVerifiedAt,
            boolean phoneVerified,
            Instant phoneVerifiedAt,
            String portalAccess,
            LocalDate dateOfBirth,
            String sex,
            String address,
            BigDecimal baselineHeightCm,
            BigDecimal baselineWeightKg,
            BigDecimal baselineBmi,
            String activityLevel,
            String goals,
            String medicalHistory
    ) {
    }

    public record OnboardingResponse(
            ProfileResponse profile,
            List<CatalogItem> conditions,
            List<CatalogItem> allergens,
            List<DeclarationSummary> declarations,
            boolean onboardingCompleted
    ) {
    }

    public record UpdateProfileRequest(
            @NotBlank(message = "Họ tên không được để trống.")
            @Size(max = 120, message = "Họ tên tối đa 120 ký tự.")
            String fullName,
            LocalDate dateOfBirth,
            @Size(max = 32, message = "Giới tính tối đa 32 ký tự.")
            String sex,
            @Size(max = 255, message = "Địa chỉ tối đa 255 ký tự.")
            String address,
            @DecimalMin(value = "0.01", message = "Chiều cao phải lớn hơn 0 cm.")
            @DecimalMax(value = "300.00", message = "Chiều cao không được vượt quá 300 cm.")
            BigDecimal baselineHeightCm,
            @DecimalMin(value = "0.01", message = "Cân nặng phải lớn hơn 0 kg.")
            @DecimalMax(value = "500.00", message = "Cân nặng không được vượt quá 500 kg.")
            BigDecimal baselineWeightKg,
            @Size(max = 32, message = "Mức độ vận động tối đa 32 ký tự.")
            String activityLevel,
            @Size(max = 1000, message = "Mục tiêu dinh dưỡng tối đa 1000 ký tự.")
            String goals,
            @Size(max = 2000, message = "Tiền sử bệnh lý tối đa 2000 ký tự.")
            String medicalHistory
    ) {
    }

    public record SaveOnboardingRequest(
            boolean draft,
            LocalDate dateOfBirth,
            @Size(max = 32, message = "Giới tính tối đa 32 ký tự.")
            String sex,
            @Size(max = 255, message = "Địa chỉ tối đa 255 ký tự.")
            String address,
            @DecimalMin(value = "0.01", message = "Chiều cao phải lớn hơn 0 cm.")
            @DecimalMax(value = "300.00", message = "Chiều cao không được vượt quá 300 cm.")
            BigDecimal baselineHeightCm,
            @DecimalMin(value = "0.01", message = "Cân nặng phải lớn hơn 0 kg.")
            @DecimalMax(value = "500.00", message = "Cân nặng không được vượt quá 500 kg.")
            BigDecimal baselineWeightKg,
            @Size(max = 32, message = "Mức độ vận động tối đa 32 ký tự.")
            String activityLevel,
            @Size(max = 1000, message = "Mục tiêu dinh dưỡng tối đa 1000 ký tự.")
            String goals,
            @Size(max = 2000, message = "Tiền sử bệnh lý tối đa 2000 ký tự.")
            String medicalHistory,
            boolean conditionsUnknown,
            List<UUID> conditionIds,
            @Size(max = 1000, message = "Mô tả bệnh lý tối đa 1000 ký tự.")
            String conditionNote,
            boolean allergiesUnknown,
            List<UUID> allergenIds,
            @Size(max = 1000, message = "Mô tả dị ứng tối đa 1000 ký tự.")
            String allergyNote
    ) {
    }
}
