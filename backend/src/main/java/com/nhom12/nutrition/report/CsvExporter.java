package com.nhom12.nutrition.report;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;

public final class CsvExporter {

    private static final byte[] UTF8_BOM = new byte[]{(byte) 0xEF, (byte) 0xBB, (byte) 0xBF};

    private CsvExporter() {
    }

    public static byte[] toCsvBytes(List<ReportDtos.ReportColumn> columns, List<Map<String, Object>> rows) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < columns.size(); i++) {
            if (i > 0) sb.append(',');
            sb.append(escapeCell(columns.get(i).label()));
        }
        sb.append("\r\n");

        for (Map<String, Object> row : rows) {
            for (int i = 0; i < columns.size(); i++) {
                if (i > 0) sb.append(',');
                Object value = row.get(columns.get(i).key());
                sb.append(escapeCell(value == null ? "" : String.valueOf(value)));
            }
            sb.append("\r\n");
        }

        byte[] content = sb.toString().getBytes(StandardCharsets.UTF_8);
        byte[] result = new byte[UTF8_BOM.length + content.length];
        System.arraycopy(UTF8_BOM, 0, result, 0, UTF8_BOM.length);
        System.arraycopy(content, 0, result, UTF8_BOM.length, content.length);
        return result;
    }

    static String escapeCell(String raw) {
        if (raw == null || raw.isEmpty()) {
            return "";
        }
        String sanitized = raw;
        char first = sanitized.charAt(0);
        if (first == '=' || first == '+' || first == '-' || first == '@' || first == '\t' || first == '\r') {
            sanitized = "'" + sanitized;
        }
        boolean needsQuotes = sanitized.indexOf(',') >= 0
                || sanitized.indexOf('"') >= 0
                || sanitized.indexOf('\n') >= 0
                || sanitized.indexOf('\r') >= 0;
        if (!needsQuotes) {
            return sanitized;
        }
        return "\"" + sanitized.replace("\"", "\"\"") + "\"";
    }
}
