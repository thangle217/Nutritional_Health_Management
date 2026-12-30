package com.nhom12.nutrition.report;

import com.nhom12.nutrition.auth.CurrentUser;
import com.nhom12.nutrition.auth.Role;
import com.nhom12.nutrition.journal.CalorieEvaluator;
import com.nhom12.nutrition.shared.error.BusinessException;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ReportService {

    private final ReportStore store;
    private final Clock clock;

    @Autowired
    public ReportService(ReportStore store) {
        this(store, Clock.systemUTC());
    }

    ReportService(ReportStore store, Clock clock) {
        this.store = store;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public ReportDtos.ReportResponse generateReport(CurrentUser user, int reportId,
                                                    LocalDate fromDate, LocalDate toDate) {
        validateReportAccess(user, reportId);

        LocalDate todayVn = LocalDate.now(clock.withZone(CalorieEvaluator.VIETNAM_ZONE));
        LocalDate effectiveTo = toDate != null ? toDate : todayVn;
        LocalDate effectiveFrom = fromDate != null ? fromDate : effectiveTo.minusDays(30);
        if (effectiveFrom.isAfter(effectiveTo)) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_DATE_RANGE",
                    "Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc");
        }

        UUID doctorFilter = user.role() == Role.DOCTOR ? user.clinicianId() : null;
        String scope = user.role() == Role.DOCTOR
                ? "Phạm vi bác sĩ phụ trách tại thời điểm phát sinh"
                : (user.role() == Role.HEAD_DOCTOR ? "Toàn khoa (Trưởng khoa)" : "Vận hành hệ thống (Quản trị viên)");

        Instant fromTs = effectiveFrom.atStartOfDay(CalorieEvaluator.VIETNAM_ZONE).toInstant();
        Instant toTs = effectiveTo.plusDays(1).atStartOfDay(CalorieEvaluator.VIETNAM_ZONE).toInstant().minusNanos(1);

        return switch (reportId) {
            case 1 -> new ReportDtos.ReportResponse(
                    1, "Báo cáo 1: Tuân thủ Nhật ký Ăn uống", scope, effectiveFrom, effectiveTo, clock.instant(),
                    List.of(
                            new ReportDtos.ReportColumn("journal_date", "Ngày nhật ký"),
                            new ReportDtos.ReportColumn("patient_name", "Bệnh nhân"),
                            new ReportDtos.ReportColumn("doctor_at_time", "Bác sĩ phụ trách tại thời điểm"),
                            new ReportDtos.ReportColumn("state", "Trạng thái"),
                            new ReportDtos.ReportColumn("paused_day", "Ngày tạm dừng"),
                            new ReportDtos.ReportColumn("total_kcal", "Tổng Calo (kcal)"),
                            new ReportDtos.ReportColumn("water_ml", "Nước (ml)")
                    ),
                    store.report1JournalCompliance(effectiveFrom, effectiveTo, doctorFilter)
            );
            case 2 -> new ReportDtos.ReportResponse(
                    2, "Báo cáo 2: Đánh giá Lệch Calo & Cảnh báo Vàng", scope, effectiveFrom, effectiveTo, clock.instant(),
                    List.of(
                            new ReportDtos.ReportColumn("journal_date", "Ngày"),
                            new ReportDtos.ReportColumn("patient_name", "Bệnh nhân"),
                            new ReportDtos.ReportColumn("doctor_at_time", "Bác sĩ phụ trách tại thời điểm"),
                            new ReportDtos.ReportColumn("state", "Kết quả đánh giá"),
                            new ReportDtos.ReportColumn("actual_kcal", "Calo thực tế (kcal)"),
                            new ReportDtos.ReportColumn("target_kcal", "Calo mục tiêu (kcal)"),
                            new ReportDtos.ReportColumn("deviation_percent", "Độ lệch (%)")
                    ),
                    store.report2CalorieYellow(effectiveFrom, effectiveTo, doctorFilter)
            );
            case 3 -> new ReportDtos.ReportResponse(
                    3, "Báo cáo 3: Cảnh báo Đỏ & Tuân thủ SLA (60p/2h)", scope, effectiveFrom, effectiveTo, clock.instant(),
                    List.of(
                            new ReportDtos.ReportColumn("occurred_at", "Thời điểm phát sinh"),
                            new ReportDtos.ReportColumn("patient_name", "Bệnh nhân"),
                            new ReportDtos.ReportColumn("doctor_at_time", "Bác sĩ phụ trách tại thời điểm"),
                            new ReportDtos.ReportColumn("status", "Trạng thái"),
                            new ReportDtos.ReportColumn("acknowledged_at", "Thời điểm tiếp nhận"),
                            new ReportDtos.ReportColumn("resolved_at", "Thời điểm giải quyết"),
                            new ReportDtos.ReportColumn("ack_sla_met", "Đạt SLA tiếp nhận (60p)"),
                            new ReportDtos.ReportColumn("resolve_sla_met", "Đạt SLA giải quyết (2h)")
                    ),
                    store.report3RedAlertSla(fromTs, toTs, doctorFilter)
            );
            case 4 -> new ReportDtos.ReportResponse(
                    4, "Báo cáo 4: Tải theo dõi Bác sĩ (Giới hạn 30 ca)", scope, effectiveFrom, effectiveTo, clock.instant(),
                    List.of(
                            new ReportDtos.ReportColumn("doctor_name", "Bác sĩ"),
                            new ReportDtos.ReportColumn("doctor_email", "Email"),
                            new ReportDtos.ReportColumn("tracking_count", "Đang theo dõi"),
                            new ReportDtos.ReportColumn("other_assigned_count", "Tạm dừng / Chờ"),
                            new ReportDtos.ReportColumn("remaining_slots", "Suất còn trống")
                    ),
                    store.report4DoctorLoad(doctorFilter)
            );
            case 5 -> new ReportDtos.ReportResponse(
                    5, "Báo cáo 5: Yêu cầu Hiệu chỉnh Nhật ký sau 48 giờ", scope, effectiveFrom, effectiveTo, clock.instant(),
                    List.of(
                            new ReportDtos.ReportColumn("journal_date", "Ngày nhật ký"),
                            new ReportDtos.ReportColumn("patient_name", "Bệnh nhân"),
                            new ReportDtos.ReportColumn("doctor_at_time", "Bác sĩ xử lý / phụ trách"),
                            new ReportDtos.ReportColumn("status", "Trạng thái"),
                            new ReportDtos.ReportColumn("patient_reason", "Lý do bệnh nhân"),
                            new ReportDtos.ReportColumn("reviewed_at", "Thời điểm duyệt")
                    ),
                    store.report5CorrectionRequests(effectiveFrom, effectiveTo, doctorFilter)
            );
            case 6 -> new ReportDtos.ReportResponse(
                    6, "Báo cáo 6: Sự kiện Theo dõi Tự động (BR-06 / BR-07)", scope, effectiveFrom, effectiveTo, clock.instant(),
                    List.of(
                            new ReportDtos.ReportColumn("event_date", "Ngày sự kiện"),
                            new ReportDtos.ReportColumn("patient_name", "Bệnh nhân"),
                            new ReportDtos.ReportColumn("doctor_at_time", "Bác sĩ phụ trách tại thời điểm"),
                            new ReportDtos.ReportColumn("event_type", "Loại sự kiện"),
                            new ReportDtos.ReportColumn("state", "Chi tiết trạng thái"),
                            new ReportDtos.ReportColumn("raised_at", "Thời điểm ghi nhận")
                    ),
                    store.report6FollowUpEvents(effectiveFrom, effectiveTo, doctorFilter)
            );
            case 7 -> new ReportDtos.ReportResponse(
                    7, "Báo cáo 7: Vận hành Hệ thống & Tác vụ nền (Quản trị)", scope, effectiveFrom, effectiveTo, clock.instant(),
                    List.of(
                            new ReportDtos.ReportColumn("run_id", "Mã lượt chạy"),
                            new ReportDtos.ReportColumn("task_code", "Mã tác vụ"),
                            new ReportDtos.ReportColumn("status", "Trạng thái"),
                            new ReportDtos.ReportColumn("started_at", "Bắt đầu"),
                            new ReportDtos.ReportColumn("finished_at", "Kết thúc")
                    ),
                    store.report7AdminOperations(fromTs, toTs)
            );
            default -> throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_REPORT_ID",
                    "Mã báo cáo chỉ hợp lệ từ 1 đến 7");
        };
    }

    @Transactional
    public byte[] exportReportCsv(CurrentUser user, int reportId, LocalDate fromDate, LocalDate toDate) {
        ReportDtos.ReportResponse report = generateReport(user, reportId, fromDate, toDate);
        store.recordExportAudit(user.userId(), reportId, "CSV");
        return CsvExporter.toCsvBytes(report.columns(), report.rows());
    }

    public static void validateReportAccess(CurrentUser user, int reportId) {
        if (reportId < 1 || reportId > 7) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_REPORT_ID",
                    "Mã báo cáo chỉ hợp lệ từ 1 đến 7");
        }
        if (reportId == 7) {
            if (user.role() != Role.ADMIN) {
                throw new BusinessException(HttpStatus.FORBIDDEN, "FORBIDDEN",
                        "Báo cáo quản trị #7 chỉ dành cho Quản trị viên (ADMIN)");
            }
            return;
        }
        if (user.role() == Role.DOCTOR) {
            if (user.clinicianId() == null) {
                throw new BusinessException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Tài khoản không gắn hồ sơ bác sĩ");
            }
            return;
        }
        if (user.role() == Role.HEAD_DOCTOR) {
            return;
        }
        throw new BusinessException(HttpStatus.FORBIDDEN, "FORBIDDEN",
                "Bạn không có quyền truy cập báo cáo chuyên môn #" + reportId);
    }
}
