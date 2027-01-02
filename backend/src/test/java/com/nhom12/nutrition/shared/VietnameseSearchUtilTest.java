package com.nhom12.nutrition.shared;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

class VietnameseSearchUtilTest {
    @Test
    void mappingLengthsMatchExactly() {
        assertEquals(VietnameseSearchUtil.ACCENTED.length(), VietnameseSearchUtil.PLAIN.length());
        assertEquals(67, VietnameseSearchUtil.ACCENTED.length());
    }

    @Test
    void normalizesVietnameseTextAndCodes() {
        assertNull(VietnameseSearchUtil.normalize(null));
        assertEquals("", VietnameseSearchUtil.normalize("   "));
        assertEquals("com gao lut hap", VietnameseSearchUtil.normalize("Cơm gạo lứt hấp"));
        assertEquals("pho ga ta", VietnameseSearchUtil.normalize("Phở gà ta"));
        assertEquals("dang thu huong", VietnameseSearchUtil.normalize("Đặng Thu Hương"));
        assertEquals("bn-4", VietnameseSearchUtil.normalize("  BN-4 "));
    }

    @Test
    void buildsTranslateSqlExpression() {
        String expr = VietnameseSearchUtil.sqlNormalized("fv.name");
        assertTrue(expr.startsWith("translate(lower(fv.name), '"));
        assertTrue(expr.endsWith("')"));
    }
}
