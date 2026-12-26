package com.nhom12.nutrition.mealplan;

import com.nhom12.nutrition.shared.error.BusinessException;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import org.springframework.http.HttpStatus;

public final class PrescriptionRules {
    private PrescriptionRules() {}

    public static void validatePeriod(LocalDate start, LocalDate end) {
        long days = ChronoUnit.DAYS.between(start, end) + 1;
        if (days < 7 || days > 30) throw invalid("Phiếu phải dài từ 7 đến 30 ngày");
    }

    public static void validateMacros(BigDecimal protein, BigDecimal carb, BigDecimal fat) {
        if (protein.add(carb).add(fat).compareTo(BigDecimal.valueOf(100)) != 0) {
            throw invalid("P+C+L phải bằng 100%");
        }
    }

    public static void validateAdjustmentWindow(LocalDate effectiveOn, LocalDate today,
                                                LocalDate periodStart, LocalDate periodEnd) {
        if (effectiveOn == null || today == null || periodStart == null || periodEnd == null
                || !effectiveOn.isAfter(today)
                || effectiveOn.isBefore(periodStart)
                || effectiveOn.isAfter(periodEnd)) {
            throw invalid("Phiên bản điều chỉnh phải bắt đầu sau hôm nay và trong kỳ phiếu");
        }
    }

    public static void validateAdjustmentRange(LocalDate effectiveOn, LocalDate throughDate,
                                               LocalDate today, LocalDate periodStart, LocalDate periodEnd) {
        validateAdjustmentWindow(effectiveOn, today, periodStart, periodEnd);
        if (throughDate == null || throughDate.isBefore(effectiveOn) || throughDate.isAfter(periodEnd)) {
            throw invalid("Ngày kết thúc điều chỉnh phải lớn hơn hoặc bằng ngày bắt đầu và nằm trong kỳ phiếu");
        }
    }

    private static BusinessException invalid(String message) {
        return new BusinessException(HttpStatus.BAD_REQUEST, "BUSINESS_RULE_VIOLATION", message);
    }
}
