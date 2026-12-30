package com.nhom12.nutrition.audit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;

import com.nhom12.nutrition.auth.CurrentUser;
import com.nhom12.nutrition.auth.Role;
import com.nhom12.nutrition.report.CsvExporter;
import com.nhom12.nutrition.report.FollowUpJobService;
import com.nhom12.nutrition.report.ReportDtos;
import com.nhom12.nutrition.report.ReportService;
import com.nhom12.nutrition.shared.error.BusinessException;
import java.nio.charset.StandardCharsets;
import java.sql.Date;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class ReportAndAdminOpsTest {

    @Test
    void enforcesReportRoleBoundariesAndPreventsDataLeak() {
        CurrentUser admin = new CurrentUser(UUID.randomUUID(), Role.ADMIN, null, null);
        CurrentUser doctor = new CurrentUser(UUID.randomUUID(), Role.DOCTOR, null, UUID.randomUUID());
        CurrentUser patient = new CurrentUser(UUID.randomUUID(), Role.PATIENT, UUID.randomUUID(), null);

        // Admin cannot access clinical reports 1..6; can access report 7
        assertThatThrownBy(() -> ReportService.validateReportAccess(admin, 1))
                .isInstanceOf(BusinessException.class);
        ReportService.validateReportAccess(admin, 7);

        // Doctor cannot access admin report 7; can access clinical reports 1..6
        assertThatThrownBy(() -> ReportService.validateReportAccess(doctor, 7))
                .isInstanceOf(BusinessException.class);
        ReportService.validateReportAccess(doctor, 3);

        // Patient cannot access any report
        assertThatThrownBy(() -> ReportService.validateReportAccess(patient, 1))
                .isInstanceOf(BusinessException.class);
    }

    @Test
    void csvExporterAddsUtf8BomAndEscapesFormulaInjection() {
        byte[] bytes = CsvExporter.toCsvBytes(
                List.of(new ReportDtos.ReportColumn("name", "Bệnh nhân")),
                List.of(Map.of("name", "=CMD()"))
        );
        assertThat(bytes[0]).isEqualTo((byte) 0xEF);
        assertThat(bytes[1]).isEqualTo((byte) 0xBB);
        assertThat(bytes[2]).isEqualTo((byte) 0xBF);
        String text = new String(bytes, 3, bytes.length - 3, StandardCharsets.UTF_8);
        assertThat(text).contains("'=CMD()");
    }

    @Test
    void csvExporterFormatsDatesAndTimestampsInVietnamDMY() {
        byte[] bytes = CsvExporter.toCsvBytes(
                List.of(
                        new ReportDtos.ReportColumn("d1", "Ngày"),
                        new ReportDtos.ReportColumn("d2", "SQL Date"),
                        new ReportDtos.ReportColumn("t1", "Instant"),
                        new ReportDtos.ReportColumn("t2", "Timestamp")
                ),
                List.of(Map.of(
                        "d1", LocalDate.of(2026, 12, 5),
                        "d2", Date.valueOf(LocalDate.of(2026, 1, 9)),
                        "t1", Instant.parse("2026-12-05T18:30:00Z"),
                        "t2", Timestamp.from(Instant.parse("2026-12-05T17:00:00Z"))
                ))
        );
        String text = new String(bytes, 3, bytes.length - 3, StandardCharsets.UTF_8);
        assertThat(text).contains("05/12/2026,09/01/2026,06/12/2026 01:30,06/12/2026 00:00");
    }

    @Test
    void adminClinicalAuditViewRequiresSupportReason() {
        AdminOpsService service = new AdminOpsService(mock(AdminOpsStore.class), mock(FollowUpJobService.class));
        CurrentUser admin = new CurrentUser(UUID.randomUUID(), Role.ADMIN, null, null);

        assertThatThrownBy(() -> service.listAuditLogs(admin, null, null, true, "   ", 20))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("lý do hỗ trợ");
    }
}
