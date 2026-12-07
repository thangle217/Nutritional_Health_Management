package com.nhom12.nutrition.patient;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.nhom12.nutrition.shared.error.BusinessException;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class PatientProfileServiceTest {

    private static final UUID PATIENT_ID = UUID.fromString("10000000-0000-4000-8000-000000000005");
    private static final UUID CONDITION_ID = UUID.fromString("40000000-0000-4000-8000-000000000001");
    private static final UUID ALLERGEN_ID = UUID.fromString("41000000-0000-4000-8000-000000000001");

    @Mock
    private PatientProfileStore store;

    private PatientProfileService service;

    @BeforeEach
    void setUp() {
        service = new PatientProfileService(store);
    }

    @Test
    void calculateBmiMatchesPostgresFormulaAndRejectsNonPositiveValues() {
        assertThat(PatientProfileService.calculateBmi(new BigDecimal("170"), new BigDecimal("74.5")))
                .isEqualByComparingTo(new BigDecimal("25.78"));
        assertThat(PatientProfileService.calculateBmi(BigDecimal.ZERO, new BigDecimal("70"))).isNull();
        assertThat(PatientProfileService.calculateBmi(new BigDecimal("170"), new BigDecimal("-5"))).isNull();
        assertThat(PatientProfileService.calculateBmi(null, new BigDecimal("70"))).isNull();
    }

    @Test
    void saveOnboardingDraftAllowsPartialDataAndUnknownConditionsAllergies() {
        when(store.findProfile(PATIENT_ID)).thenReturn(Optional.of(sampleProfile(new BigDecimal("170.00"), new BigDecimal("74.50"))));
        when(store.listConditions()).thenReturn(List.of());
        when(store.listAllergens()).thenReturn(List.of());
        when(store.listDeclarations(PATIENT_ID)).thenReturn(List.of());

        var request = new PatientProfileDtos.SaveOnboardingRequest(
                true,
                null,
                null,
                "Quận 3, TP.HCM",
                new BigDecimal("170"),
                new BigDecimal("74.5"),
                null,
                null,
                null,
                true,
                List.of(CONDITION_ID),
                "ignored when unknown",
                true,
                List.of(ALLERGEN_ID),
                "ignored when unknown"
        );

        var response = service.saveMyOnboarding(PATIENT_ID, request);

        assertThat(response.profile().baselineBmi()).isEqualByComparingTo(new BigDecimal("25.78"));
        verify(store).updatePatientBasics(
                eq(PATIENT_ID), eq(null), eq(null), eq("Quận 3, TP.HCM"),
                eq(new BigDecimal("170.00")), eq(new BigDecimal("74.50")),
                eq(null), eq(null), eq(null)
        );
        verify(store, never()).insertConditionDeclarationIfAbsent(any(), any(), any());
        verify(store, never()).insertAllergyDeclarationIfAbsent(any(), any(), any());
    }

    @Test
    void saveOnboardingFinalRequiresMinimumFieldsAndAcceptsUnknownSelections() {
        when(store.findProfile(PATIENT_ID)).thenReturn(Optional.of(sampleProfile(new BigDecimal("170.00"), new BigDecimal("74.50"))));

        var incomplete = new PatientProfileDtos.SaveOnboardingRequest(
                false, null, null, null, null, null, null, null, null,
                true, List.of(), null, true, List.of(), null
        );

        assertThatThrownBy(() -> service.saveMyOnboarding(PATIENT_ID, incomplete))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> {
                    BusinessException be = (BusinessException) ex;
                    assertThat(be.getCode()).isEqualTo("VALIDATION_ERROR");
                    assertThat(be.getMessage()).contains("ngày sinh", "giới tính", "chiều cao", "cân nặng", "vận động", "mục tiêu");
                });

        when(store.conditionExists(CONDITION_ID)).thenReturn(true);
        when(store.allergenExists(ALLERGEN_ID)).thenReturn(true);
        when(store.listConditions()).thenReturn(List.of(new PatientProfileDtos.CatalogItem(CONDITION_ID, "Đái tháo đường type 2")));
        when(store.listAllergens()).thenReturn(List.of(new PatientProfileDtos.CatalogItem(ALLERGEN_ID, "Hải sản có vỏ")));
        when(store.listDeclarations(PATIENT_ID)).thenReturn(List.of());

        var valid = new PatientProfileDtos.SaveOnboardingRequest(
                false,
                LocalDate.of(1990, 5, 14),
                "male",
                "Quận 1, TP.HCM",
                new BigDecimal("170"),
                new BigDecimal("74.5"),
                "moderate",
                "Giảm 4 kg trong 2 tháng",
                "Tiền đái tháo đường",
                false,
                List.of(CONDITION_ID),
                "Theo dõi định kỳ",
                false,
                List.of(ALLERGEN_ID),
                "Nổi mề đay"
        );

        var result = service.saveMyOnboarding(PATIENT_ID, valid);

        assertThat(result.onboardingCompleted()).isTrue();
        verify(store).insertConditionDeclarationIfAbsent(PATIENT_ID, CONDITION_ID, "Theo dõi định kỳ");
        verify(store).insertAllergyDeclarationIfAbsent(PATIENT_ID, ALLERGEN_ID, "Nổi mề đay");
    }

    @Test
    void updateProfileRejectsInvalidSexAndFutureDateOfBirth() {
        when(store.findProfile(PATIENT_ID)).thenReturn(Optional.of(sampleProfile(new BigDecimal("170.00"), new BigDecimal("74.50"))));

        var request = new PatientProfileDtos.UpdateProfileRequest(
                "Lê Văn An",
                LocalDate.now().plusDays(5),
                "INVALID_SEX",
                "TP.HCM",
                new BigDecimal("170"),
                new BigDecimal("70"),
                "INVALID_ACTIVITY",
                "Giữ cân",
                null
        );

        assertThatThrownBy(() -> service.updateMyProfile(PATIENT_ID, request))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> {
                    BusinessException be = (BusinessException) ex;
                    assertThat(be.getCode()).isEqualTo("VALIDATION_ERROR");
                    assertThat(be.getMessage()).contains("Ngày sinh", "giới tính", "vận động");
                });
    }

    private static PatientProfileDtos.ProfileResponse sampleProfile(BigDecimal height, BigDecimal weight) {
        return new PatientProfileDtos.ProfileResponse(
                PATIENT_ID,
                PATIENT_ID,
                1L,
                "BN-000001",
                LocalDate.of(2026, 11, 25),
                "Lê Văn An",
                "benhnhan1@nhom12.local",
                "+84901000005",
                true,
                Instant.now(),
                false,
                null,
                "LIMITED",
                LocalDate.of(1990, 5, 14),
                "MALE",
                "Quận 3, TP.HCM",
                height,
                weight,
                PatientProfileService.calculateBmi(height, weight),
                "MODERATE",
                "Kiểm soát đường huyết",
                "Tiền đái tháo đường"
        );
    }
}
