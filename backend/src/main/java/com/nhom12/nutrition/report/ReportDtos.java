package com.nhom12.nutrition.report;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

public final class ReportDtos {

    private ReportDtos() {
    }

    public record ReportColumn(String key, String label) {
    }

    public record ReportResponse(
            int reportId,
            String title,
            String scopeDescription,
            LocalDate fromDate,
            LocalDate toDate,
            Instant generatedAt,
            List<ReportColumn> columns,
            List<Map<String, Object>> rows
    ) {
    }
}
