package com.nhom12.nutrition.mealplan;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;
import java.math.BigDecimal;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;

class PrescriptionRulesTest {
    @Test
    void acceptsPrescriptionPeriodBetweenSevenAndThirtyDays() {
        assertDoesNotThrow(() -> PrescriptionRules.validatePeriod(LocalDate.of(2026, 1, 1), LocalDate.of(2026, 1, 7)));
        assertDoesNotThrow(() -> PrescriptionRules.validatePeriod(LocalDate.of(2026, 1, 1), LocalDate.of(2026, 1, 30)));
    }

    @Test
    void rejectsPeriodOutsideRangeAndInvalidMacros() {
        assertThrows(RuntimeException.class, () -> PrescriptionRules.validatePeriod(LocalDate.of(2026, 1, 1), LocalDate.of(2026, 1, 6)));
        assertThrows(RuntimeException.class, () -> PrescriptionRules.validatePeriod(LocalDate.of(2026, 1, 1), LocalDate.of(2026, 2, 1)));
        assertThrows(RuntimeException.class, () -> PrescriptionRules.validateMacros(new BigDecimal("30"), new BigDecimal("40"), new BigDecimal("20")));
    }

    @Test
    void acceptsOnlyFutureAdjustmentDatesInsidePrescriptionPeriod() {
        LocalDate today = LocalDate.of(2026, 12, 8);
        assertDoesNotThrow(() -> PrescriptionRules.validateAdjustmentWindow(
                LocalDate.of(2026, 12, 10), today,
                LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 14)));
        assertThrows(RuntimeException.class, () -> PrescriptionRules.validateAdjustmentWindow(
                LocalDate.of(2026, 12, 8), today,
                LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 14)));
        assertThrows(RuntimeException.class, () -> PrescriptionRules.validateAdjustmentWindow(
                LocalDate.of(2026, 12, 15), today,
                LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 14)));
    }

    @Test
    void allowsMidPeriodAdjustmentShorterThanSevenDaysWithinPeriod() {
        LocalDate today = LocalDate.of(2026, 12, 10);
        LocalDate periodStart = LocalDate.of(2026, 12, 1);
        LocalDate periodEnd = LocalDate.of(2026, 12, 14);
        // 4 days left (Dec 11..14) must be ALLOWED
        assertDoesNotThrow(() -> PrescriptionRules.validateAdjustmentRange(
                LocalDate.of(2026, 12, 11), LocalDate.of(2026, 12, 14),
                today, periodStart, periodEnd));
        // Exceeding periodEnd must be REJECTED
        assertThrows(RuntimeException.class, () -> PrescriptionRules.validateAdjustmentRange(
                LocalDate.of(2026, 12, 11), LocalDate.of(2026, 12, 15),
                today, periodStart, periodEnd));
        // throughDate before effectiveOn must be REJECTED
        assertThrows(RuntimeException.class, () -> PrescriptionRules.validateAdjustmentRange(
                LocalDate.of(2026, 12, 12), LocalDate.of(2026, 12, 11),
                today, periodStart, periodEnd));
    }
}
