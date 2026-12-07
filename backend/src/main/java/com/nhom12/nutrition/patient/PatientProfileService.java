package com.nhom12.nutrition.patient;

import com.nhom12.nutrition.shared.error.BusinessException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class PatientProfileService {

    private static final ZoneId VIETNAM_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final Set<String> ALLOWED_SEX = Set.of("MALE", "FEMALE", "OTHER", "PREFER_NOT_TO_SAY");
    private static final Set<String> ALLOWED_ACTIVITY = Set.of("SEDENTARY", "LIGHT", "MODERATE", "ACTIVE", "VERY_ACTIVE");
    private static final BigDecimal HUNDRED = new BigDecimal("100");
    private static final BigDecimal MAX_HEIGHT_CM = new BigDecimal("300.00");
    private static final BigDecimal MAX_WEIGHT_KG = new BigDecimal("500.00");

    private final PatientProfileStore store;

    public PatientProfileService(PatientProfileStore store) {
        this.store = store;
    }

    @Transactional(readOnly = true)
    public PatientProfileDtos.ProfileResponse getMyProfile(UUID patientId) {
        return requireProfile(patientId);
    }

    @Transactional
    public PatientProfileDtos.ProfileResponse updateMyProfile(UUID patientId, PatientProfileDtos.UpdateProfileRequest request) {
        requireProfile(patientId);
        Map<String, String> fieldErrors = new LinkedHashMap<>();
        String fullName = normalizeText(request.fullName());
        if (fullName == null) {
            fieldErrors.put("fullName", "Họ tên không được để trống.");
        }
        String sex = validateSex(request.sex(), fieldErrors);
        String activityLevel = validateActivityLevel(request.activityLevel(), fieldErrors);
        validateDateOfBirth(request.dateOfBirth(), fieldErrors);
        validateMeasurements(request.baselineHeightCm(), request.baselineWeightKg(), fieldErrors);
        if (!fieldErrors.isEmpty()) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", String.join(" ", fieldErrors.values()));
        }

        store.updateUserFullName(patientId, fullName);
        store.updatePatientBasics(
                patientId,
                request.dateOfBirth(),
                sex,
                normalizeText(request.address()),
                scaleTwo(request.baselineHeightCm()),
                scaleTwo(request.baselineWeightKg()),
                activityLevel,
                normalizeText(request.goals()),
                normalizeText(request.medicalHistory())
        );
        return requireProfile(patientId);
    }

    @Transactional(readOnly = true)
    public PatientProfileDtos.OnboardingResponse getMyOnboarding(UUID patientId) {
        var profile = requireProfile(patientId);
        var conditions = store.listConditions();
        var allergens = store.listAllergens();
        var declarations = store.listDeclarations(patientId);
        return new PatientProfileDtos.OnboardingResponse(
                profile,
                conditions,
                allergens,
                declarations,
                isOnboardingCompleted(profile)
        );
    }

    @Transactional
    public PatientProfileDtos.OnboardingResponse saveMyOnboarding(
            UUID patientId,
            PatientProfileDtos.SaveOnboardingRequest request
    ) {
        requireProfile(patientId);
        Map<String, String> fieldErrors = new LinkedHashMap<>();

        String sex = validateSex(request.sex(), fieldErrors);
        String activityLevel = validateActivityLevel(request.activityLevel(), fieldErrors);
        validateDateOfBirth(request.dateOfBirth(), fieldErrors);
        validateMeasurements(request.baselineHeightCm(), request.baselineWeightKg(), fieldErrors);

        String goals = normalizeText(request.goals());
        if (!request.draft()) {
            if (request.dateOfBirth() == null) {
                fieldErrors.put("dateOfBirth", "Vui lòng nhập ngày sinh.");
            }
            if (sex == null) {
                fieldErrors.put("sex", "Vui lòng chọn giới tính.");
            }
            if (request.baselineHeightCm() == null) {
                fieldErrors.put("baselineHeightCm", "Vui lòng nhập chiều cao ban đầu (cm).");
            }
            if (request.baselineWeightKg() == null) {
                fieldErrors.put("baselineWeightKg", "Vui lòng nhập cân nặng ban đầu (kg).");
            }
            if (activityLevel == null) {
                fieldErrors.put("activityLevel", "Vui lòng chọn mức độ vận động.");
            }
            if (goals == null) {
                fieldErrors.put("goals", "Vui lòng nhập mục tiêu dinh dưỡng cá nhân.");
            }
        }

        List<UUID> conditionIds = request.conditionsUnknown() || request.conditionIds() == null
                ? List.of()
                : request.conditionIds().stream().distinct().toList();
        List<UUID> allergenIds = request.allergiesUnknown() || request.allergenIds() == null
                ? List.of()
                : request.allergenIds().stream().distinct().toList();

        for (UUID conditionId : conditionIds) {
            if (!store.conditionExists(conditionId)) {
                fieldErrors.put("conditionIds", "Bệnh lý được chọn không tồn tại trong danh mục.");
                break;
            }
        }
        for (UUID allergenId : allergenIds) {
            if (!store.allergenExists(allergenId)) {
                fieldErrors.put("allergenIds", "Tác nhân dị ứng được chọn không tồn tại trong danh mục.");
                break;
            }
        }

        if (!fieldErrors.isEmpty()) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", String.join(" ", fieldErrors.values()));
        }

        store.updatePatientBasics(
                patientId,
                request.dateOfBirth(),
                sex,
                normalizeText(request.address()),
                scaleTwo(request.baselineHeightCm()),
                scaleTwo(request.baselineWeightKg()),
                activityLevel,
                goals,
                normalizeText(request.medicalHistory())
        );

        String conditionNote = normalizeText(request.conditionNote());
        if (!request.conditionsUnknown()) {
            if (!conditionIds.isEmpty()) {
                for (UUID conditionId : conditionIds) {
                    store.insertConditionDeclarationIfAbsent(patientId, conditionId, conditionNote);
                }
            } else if (conditionNote != null) {
                store.insertConditionDeclarationIfAbsent(patientId, null, conditionNote);
            }
        }

        String allergyNote = normalizeText(request.allergyNote());
        if (!request.allergiesUnknown()) {
            if (!allergenIds.isEmpty()) {
                for (UUID allergenId : allergenIds) {
                    store.insertAllergyDeclarationIfAbsent(patientId, allergenId, allergyNote);
                }
            } else if (allergyNote != null) {
                store.insertAllergyDeclarationIfAbsent(patientId, null, allergyNote);
            }
        }

        var updated = requireProfile(patientId);
        return new PatientProfileDtos.OnboardingResponse(
                updated,
                store.listConditions(),
                store.listAllergens(),
                store.listDeclarations(patientId),
                isOnboardingCompleted(updated)
        );
    }

    public static BigDecimal calculateBmi(BigDecimal heightCm, BigDecimal weightKg) {
        if (heightCm == null || weightKg == null
                || heightCm.compareTo(BigDecimal.ZERO) <= 0
                || weightKg.compareTo(BigDecimal.ZERO) <= 0) {
            return null;
        }
        BigDecimal heightM = heightCm.divide(HUNDRED, 6, RoundingMode.HALF_UP);
        BigDecimal heightSquared = heightM.multiply(heightM);
        return weightKg.divide(heightSquared, 2, RoundingMode.HALF_UP);
    }

    private PatientProfileDtos.ProfileResponse requireProfile(UUID patientId) {
        return store.findProfile(patientId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "PATIENT_NOT_FOUND", "Không tìm thấy hồ sơ bệnh nhân."));
    }

    private static boolean isOnboardingCompleted(PatientProfileDtos.ProfileResponse profile) {
        return profile.dateOfBirth() != null
                && normalizeText(profile.sex()) != null
                && profile.baselineHeightCm() != null
                && profile.baselineWeightKg() != null
                && normalizeText(profile.activityLevel()) != null
                && normalizeText(profile.goals()) != null;
    }

    private static void validateDateOfBirth(LocalDate dateOfBirth, Map<String, String> fieldErrors) {
        if (dateOfBirth == null) {
            return;
        }
        LocalDate today = LocalDate.now(VIETNAM_ZONE);
        if (dateOfBirth.isAfter(today)) {
            fieldErrors.put("dateOfBirth", "Ngày sinh không được lớn hơn ngày hiện tại.");
        } else if (dateOfBirth.isBefore(LocalDate.of(1900, 1, 1))) {
            fieldErrors.put("dateOfBirth", "Ngày sinh không hợp lệ.");
        }
    }

    private static void validateMeasurements(BigDecimal heightCm, BigDecimal weightKg, Map<String, String> fieldErrors) {
        if (heightCm != null) {
            if (heightCm.compareTo(BigDecimal.ZERO) <= 0) {
                fieldErrors.put("baselineHeightCm", "Chiều cao phải lớn hơn 0 cm.");
            } else if (heightCm.compareTo(MAX_HEIGHT_CM) > 0) {
                fieldErrors.put("baselineHeightCm", "Chiều cao không được vượt quá 300 cm.");
            }
        }
        if (weightKg != null) {
            if (weightKg.compareTo(BigDecimal.ZERO) <= 0) {
                fieldErrors.put("baselineWeightKg", "Cân nặng phải lớn hơn 0 kg.");
            } else if (weightKg.compareTo(MAX_WEIGHT_KG) > 0) {
                fieldErrors.put("baselineWeightKg", "Cân nặng không được vượt quá 500 kg.");
            }
        }
    }

    private static String validateSex(String value, Map<String, String> fieldErrors) {
        String normalized = normalizeEnum(value);
        if (normalized != null && !ALLOWED_SEX.contains(normalized)) {
            fieldErrors.put("sex", "Giá trị giới tính không hợp lệ.");
            return null;
        }
        return normalized;
    }

    private static String validateActivityLevel(String value, Map<String, String> fieldErrors) {
        String normalized = normalizeEnum(value);
        if (normalized != null && !ALLOWED_ACTIVITY.contains(normalized)) {
            fieldErrors.put("activityLevel", "Giá trị mức độ vận động không hợp lệ.");
            return null;
        }
        return normalized;
    }

    private static String normalizeEnum(String value) {
        String trimmed = normalizeText(value);
        return trimmed == null ? null : trimmed.toUpperCase(Locale.ROOT);
    }

    private static String normalizeText(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.strip();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private static BigDecimal scaleTwo(BigDecimal value) {
        return value == null ? null : value.setScale(2, RoundingMode.HALF_UP);
    }
}
