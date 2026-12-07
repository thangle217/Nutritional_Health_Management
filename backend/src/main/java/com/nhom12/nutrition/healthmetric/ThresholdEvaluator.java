package com.nhom12.nutrition.healthmetric;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;

public final class ThresholdEvaluator {

    private ThresholdEvaluator() {
    }

    /**
     * Resolves the highest-priority rule:
     * 1. Patient-specific rule (patientId != null)
     * 2. Confirmed condition rule (conditionId != null), lowest conditionPriority first
     * 3. General rule (patientId == null && conditionId == null)
     */
    public static RuleCandidate selectApplicableRule(List<RuleCandidate> candidates) {
        if (candidates == null || candidates.isEmpty()) {
            return null;
        }
        return candidates.stream()
                .min(Comparator.comparingInt(ThresholdEvaluator::scopeRank)
                        .thenComparingInt(r -> r.conditionPriority() == null ? Integer.MAX_VALUE : r.conditionPriority())
                        .thenComparing(RuleCandidate::versionNo, Comparator.reverseOrder()))
                .orElse(null);
    }

    private static int scopeRank(RuleCandidate rule) {
        if (rule.patientId() != null) {
            return 0;
        }
        if (rule.conditionId() != null) {
            return 1;
        }
        return 2;
    }

    public static EvaluationResult evaluate(VitalKind kind, BigDecimal value1, BigDecimal value2,
                                            List<RuleCandidate> applicableRules) {
        if (kind == VitalKind.WEIGHT) {
            return new EvaluationResult("NOT_APPLICABLE", null, List.of());
        }
        RuleCandidate chosen = selectApplicableRule(applicableRules);
        if (chosen == null || chosen.clauses().isEmpty()) {
            return new EvaluationResult("REVIEW_REQUIRED", null, List.of());
        }
        List<String> matched = new ArrayList<>();
        for (Clause clause : chosen.clauses()) {
            BigDecimal actual = switch (clause.operand()) {
                case "SYSTOLIC" -> value1;
                case "DIASTOLIC" -> value2;
                case "GLUCOSE" -> value1;
                default -> null;
            };
            if (actual != null && matches(actual, clause.comparison(), clause.limitValue())) {
                matched.add(clause.operand() + " " + clause.comparison() + " " + clause.limitValue()
                        + " (actual=" + actual + ")");
            }
        }
        if (!matched.isEmpty()) {
            return new EvaluationResult("RED", chosen.id(), matched);
        }
        return new EvaluationResult("WITHIN_CONFIG", chosen.id(), List.of());
    }

    private static boolean matches(BigDecimal actual, String comparison, BigDecimal limit) {
        int cmp = actual.compareTo(limit);
        return switch (comparison) {
            case "LT" -> cmp < 0;
            case "LE" -> cmp <= 0;
            case "GT" -> cmp > 0;
            case "GE" -> cmp >= 0;
            default -> false;
        };
    }

    public record Clause(String operand, String comparison, BigDecimal limitValue) {
    }

    public record RuleCandidate(
            UUID id,
            String code,
            int versionNo,
            UUID patientId,
            UUID conditionId,
            Integer conditionPriority,
            List<Clause> clauses
    ) {
    }

    public record EvaluationResult(String state, UUID ruleId, List<String> matchedClauses) {
    }
}
