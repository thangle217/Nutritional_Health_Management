package com.nhom12.nutrition.shared;

import java.text.Normalizer;
import java.util.Locale;

/**
 * Accent-insensitive Vietnamese search helper using standard PostgreSQL {@code translate()}
 * so it works everywhere without requiring the {@code unaccent} extension.
 */
public final class VietnameseSearchUtil {
    public static final String ACCENTED =
            "àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ";
    public static final String PLAIN =
            "aaaaaaaaaaaaaaaaaeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyyd";

    private VietnameseSearchUtil() {
    }

    public static String normalize(String input) {
        if (input == null) {
            return null;
        }
        String trimmed = input.trim();
        if (trimmed.isEmpty()) {
            return "";
        }
        String decomposed = Normalizer.normalize(trimmed, Normalizer.Form.NFD)
                .replaceAll("\\p{M}+", "")
                .replace('đ', 'd')
                .replace('Đ', 'd');
        return decomposed.toLowerCase(Locale.ROOT);
    }

    public static String sqlNormalized(String columnExpr) {
        return "translate(lower(" + columnExpr + "), '" + ACCENTED + "', '" + PLAIN + "')";
    }
}
