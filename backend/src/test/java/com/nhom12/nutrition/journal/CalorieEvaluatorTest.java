package com.nhom12.nutrition.journal;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZonedDateTime;
import org.junit.jupiter.api.Test;

class CalorieEvaluatorTest {

    @Test
    void exactFifteenPercentDeviationDoesNotTriggerYellowAlert() {
        var upper = CalorieEvaluator.evaluate(new BigDecimal("2300"), new BigDecimal("2000"));
        assertThat(upper.state()).isEqualTo("WITHIN_TARGET");
        assertThat(upper.yellowAlert()).isFalse();
        assertThat(upper.deviationPercent()).isEqualByComparingTo("15.0000");

        var lower = CalorieEvaluator.evaluate(new BigDecimal("1700"), new BigDecimal("2000"));
        assertThat(lower.state()).isEqualTo("WITHIN_TARGET");
        assertThat(lower.yellowAlert()).isFalse();
    }

    @Test
    void deviationAboveFifteenPercentOnEitherSideTriggersYellowAlert() {
        var upper = CalorieEvaluator.evaluate(new BigDecimal("2302"), new BigDecimal("2000"));
        assertThat(upper.state()).isEqualTo("YELLOW");
        assertThat(upper.yellowAlert()).isTrue();
        assertThat(upper.deviationPercent()).isEqualByComparingTo("15.1000");

        var lower = CalorieEvaluator.evaluate(new BigDecimal("1698"), new BigDecimal("2000"));
        assertThat(lower.state()).isEqualTo("YELLOW");
        assertThat(lower.yellowAlert()).isTrue();
    }

    @Test
    void fortyEightHourEditWindowFollowsAsiaHoChiMinhBoundary() {
        LocalDate journalDate = LocalDate.of(2026, 12, 1);
        Instant exactDeadline = ZonedDateTime.of(2026, 12, 4, 0, 0, 0, 0, CalorieEvaluator.VIETNAM_ZONE).toInstant();

        assertThat(CalorieEvaluator.isWithinEditWindow(journalDate, exactDeadline)).isTrue();
        assertThat(CalorieEvaluator.isWithinEditWindow(journalDate, exactDeadline.plusSeconds(1))).isFalse();
    }

    @Test
    void nutritionSnapshotScalingComputesExactSnapshotValues() {
        BigDecimal kcal = CalorieEvaluator.scaleNutrient(
                new BigDecimal("250"), new BigDecimal("2"), new BigDecimal("150"), new BigDecimal("100"));
        assertThat(kcal).isEqualByComparingTo("750.000");
    }
}
