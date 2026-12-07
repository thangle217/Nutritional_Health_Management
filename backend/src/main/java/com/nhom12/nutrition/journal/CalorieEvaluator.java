package com.nhom12.nutrition.journal;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;

public final class CalorieEvaluator {

    public static final ZoneId VIETNAM_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    public static final BigDecimal YELLOW_THRESHOLD_PERCENT = BigDecimal.valueOf(15);
    public static final int EDIT_WINDOW_HOURS = 48;

    private CalorieEvaluator() {
    }

    /**
     * BR-04: Deviation strictly greater than 15% on either side triggers YELLOW.
     * Exact 15.0% stays WITHIN_TARGET.
     */
    public static Evaluation evaluate(BigDecimal actualKcal, BigDecimal targetKcal) {
        if (actualKcal == null || targetKcal == null || targetKcal.compareTo(BigDecimal.ZERO) <= 0) {
            return new Evaluation("NOT_ASSESSED", null, false);
        }
        BigDecimal diff = actualKcal.subtract(targetKcal).abs();
        BigDecimal lhs = diff.multiply(BigDecimal.valueOf(100));
        BigDecimal rhs = targetKcal.multiply(YELLOW_THRESHOLD_PERCENT);
        boolean yellow = lhs.compareTo(rhs) > 0;
        BigDecimal deviationPercent = lhs.divide(targetKcal, 4, RoundingMode.HALF_UP);
        return new Evaluation(yellow ? "YELLOW" : "WITHIN_TARGET", deviationPercent, yellow);
    }

    /**
     * 48-hour self-edit deadline from the end of journalDate in Asia/Ho_Chi_Minh.
     */
    public static Instant editDeadline(LocalDate journalDate) {
        ZonedDateTime endOfJournalDay = journalDate.plusDays(1).atStartOfDay(VIETNAM_ZONE);
        return endOfJournalDay.plusHours(EDIT_WINDOW_HOURS).toInstant();
    }

    public static boolean isWithinEditWindow(LocalDate journalDate, Instant now) {
        return !now.isAfter(editDeadline(journalDate));
    }

    public static BigDecimal scaleNutrient(BigDecimal baseAmount, BigDecimal quantity,
                                           BigDecimal unitToBaseFactor, BigDecimal baseQuantity) {
        if (baseAmount == null || quantity == null || baseQuantity == null
                || baseQuantity.compareTo(BigDecimal.ZERO) <= 0) {
            return null;
        }
        BigDecimal factor = unitToBaseFactor != null ? unitToBaseFactor : BigDecimal.ONE;
        return baseAmount.multiply(quantity)
                .multiply(factor)
                .divide(baseQuantity, 3, RoundingMode.HALF_UP);
    }

    public record Evaluation(String state, BigDecimal deviationPercent, boolean yellowAlert) {
    }
}
