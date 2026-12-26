package com.nhom12.nutrition.healthmetric;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;

public final class ThresholdEvaluator {

    public static final BigDecimal GLUCOSE_MGDL_PER_MMOL = new BigDecimal("18.0182");
    public static final String EMERGENCY_GUIDANCE =
            "Chỉ số ở mức nguy kịch! Vui lòng gọi cấp cứu 115 hoặc đến ngay cơ sở y tế gần nhất, không chờ phản hồi trên ứng dụng.";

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
        return evaluate(kind, kind == VitalKind.BP ? "MMHG" : (kind == VitalKind.GLUCOSE ? "MMOL_L" : "KG"),
                value1, value2, applicableRules);
    }

    public static EvaluationResult evaluate(VitalKind kind, String measuredUnit,
                                            BigDecimal value1, BigDecimal value2,
                                            List<RuleCandidate> applicableRules) {
        if (kind == VitalKind.WEIGHT) {
            return new EvaluationResult("NOT_APPLICABLE", null, List.of());
        }
        List<RuleCandidate> prioritized = prioritizeUnitMatches(measuredUnit, applicableRules);
        RuleCandidate chosen = selectApplicableRule(prioritized);
        if (chosen == null || chosen.clauses().isEmpty()) {
            return new EvaluationResult("REVIEW_REQUIRED", null, List.of());
        }
        BigDecimal convertedGlucose = kind == VitalKind.GLUCOSE
                ? convertGlucose(value1, measuredUnit, chosen.unit())
                : value1;

        List<String> matched = new ArrayList<>();
        for (Clause clause : chosen.clauses()) {
            BigDecimal actual = switch (clause.operand()) {
                case "SYSTOLIC" -> value1;
                case "DIASTOLIC" -> value2;
                case "GLUCOSE" -> convertedGlucose;
                default -> null;
            };
            if (actual != null && matches(actual, clause.comparison(), clause.limitValue())) {
                matched.add(clause.operand() + " " + clause.comparison() + " " + clause.limitValue()
                        + " (actual=" + actual + (chosen.unit() != null ? " " + chosen.unit() : "") + ")");
            }
        }
        if (!matched.isEmpty()) {
            return new EvaluationResult("RED", chosen.id(), matched);
        }
        return new EvaluationResult("WITHIN_CONFIG", chosen.id(), List.of());
    }

    private static List<RuleCandidate> prioritizeUnitMatches(String measuredUnit, List<RuleCandidate> candidates) {
        if (candidates == null || candidates.isEmpty() || measuredUnit == null) {
            return candidates;
        }
        // Keep all candidates with matching scope rank; when exact unit rule ties with converted rule at same scope,
        // prefer exact unit match by filtering only when comparing identical scope & priority isn't needed.
        // Here selectApplicableRule chooses scope first, so only filter within the winning scope+priority if both exist.
        RuleCandidate best = selectApplicableRule(candidates);
        if (best == null) {
            return candidates;
        }
        int bestRank = scopeRank(best);
        Integer bestPrio = best.conditionPriority();
        List<RuleCandidate> exactUnitAtBestScope = candidates.stream()
                .filter(c -> scopeRank(c) == bestRank
                        && java.util.Objects.equals(c.conditionPriority(), bestPrio)
                        && c.unit() != null && c.unit().equalsIgnoreCase(measuredUnit))
                .toList();
        return exactUnitAtBestScope.isEmpty() ? candidates : exactUnitAtBestScope;
    }

    public static BigDecimal convertGlucose(BigDecimal value, String fromUnit, String toUnit) {
        if (value == null || fromUnit == null || toUnit == null || fromUnit.equalsIgnoreCase(toUnit)) {
            return value;
        }
        if ("MG_DL".equalsIgnoreCase(fromUnit) && "MMOL_L".equalsIgnoreCase(toUnit)) {
            return value.divide(GLUCOSE_MGDL_PER_MMOL, 2, RoundingMode.HALF_UP);
        }
        if ("MMOL_L".equalsIgnoreCase(fromUnit) && "MG_DL".equalsIgnoreCase(toUnit)) {
            return value.multiply(GLUCOSE_MGDL_PER_MMOL).setScale(2, RoundingMode.HALF_UP);
        }
        return value;
    }

    public static boolean isEmergencyCritical(VitalKind kind, String unit, BigDecimal value1, BigDecimal value2) {
        if (kind == null || value1 == null) {
            return false;
        }
        return switch (kind) {
            case BP -> value1.compareTo(new BigDecimal("180")) >= 0
                    || (value2 != null && value2.compareTo(new BigDecimal("120")) >= 0);
            case GLUCOSE -> {
                BigDecimal mmol = convertGlucose(value1, unit, "MMOL_L");
                yield mmol.compareTo(new BigDecimal("3.0")) < 0
                        || mmol.compareTo(new BigDecimal("16.7")) > 0;
            }
            case WEIGHT -> false;
        };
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
            String unit,
            List<Clause> clauses
    ) {
        public RuleCandidate(
                UUID id,
                String code,
                int versionNo,
                UUID patientId,
                UUID conditionId,
                Integer conditionPriority,
                List<Clause> clauses
        ) {
            this(id, code, versionNo, patientId, conditionId, conditionPriority, null, clauses);
        }
    }

    public record EvaluationResult(String state, UUID ruleId, List<String> matchedClauses) {
    }
}
