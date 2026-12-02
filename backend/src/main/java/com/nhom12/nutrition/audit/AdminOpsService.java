package com.nhom12.nutrition.audit;

import com.nhom12.nutrition.auth.CurrentUser;
import com.nhom12.nutrition.auth.Role;
import com.nhom12.nutrition.journal.CalorieEvaluator;
import com.nhom12.nutrition.report.FollowUpJobService;
import com.nhom12.nutrition.shared.error.BusinessException;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AdminOpsService {

    private final AdminOpsStore store;
    private final FollowUpJobService jobService;
    private final Clock clock;

    @Autowired
    public AdminOpsService(AdminOpsStore store, FollowUpJobService jobService) {
        this(store, jobService, Clock.systemUTC());
    }

    AdminOpsService(AdminOpsStore store, FollowUpJobService jobService, Clock clock) {
        this.store = store;
        this.jobService = jobService;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<AdminOpsDtos.SystemSettingView> listSettings(CurrentUser user) {
        requireAdmin(user);
        return store.listSettings();
    }

    @Transactional(readOnly = true)
    public AdminOpsDtos.SystemSettingView getSetting(CurrentUser user, String key) {
        requireAdmin(user);
        return store.findSettingWithHistory(key.trim())
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "SETTING_NOT_FOUND",
                        "Không tìm thấy tham số hệ thống: " + key));
    }

    @Transactional
    public AdminOpsDtos.SystemSettingView updateSetting(CurrentUser user, String key,
                                                        AdminOpsDtos.UpdateSettingRequest req) {
        requireAdmin(user);
        if (key == null || key.isBlank()) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_SETTING_KEY", "Mã tham số không được để trống");
        }
        if (req.changeReason() == null || req.changeReason().isBlank()) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "CHANGE_REASON_REQUIRED",
                    "Bắt buộc nhập lý do thay đổi tham số hệ thống (system_setting_history)");
        }
        store.upsertSettingWithHistory(
                key.trim(),
                req.valueJson(),
                req.description(),
                req.changeReason().trim(),
                user.userId(),
                clock.instant()
        );
        return store.findSettingWithHistory(key.trim()).orElseThrow();
    }

    @Transactional(readOnly = true)
    public List<AdminOpsDtos.OperationRunView> listOperations(CurrentUser user, String taskCode, int limit) {
        requireAdmin(user);
        return store.listOperations(taskCode, Math.max(1, Math.min(limit, 100)));
    }

    @Transactional
    public AdminOpsDtos.OperationRunView triggerOperation(CurrentUser user,
                                                          AdminOpsDtos.TriggerOperationRequest req) {
        requireAdmin(user);
        LocalDate asOf = req.asOfDate() != null
                ? req.asOfDate()
                : LocalDate.now(clock.withZone(CalorieEvaluator.VIETNAM_ZONE));

        Long runId = switch (req.taskCode()) {
            case "BR06_COMPLIANCE_SWEEP" -> jobService.runComplianceSweep(asOf).operationRunId();
            case "BR07_PRESCRIPTION_DUE_SWEEP" -> jobService.runPrescriptionExpirySweep(asOf).operationRunId();
            case "DB_BACKUP_CHECK" -> {
                Instant now = clock.instant();
                String note = req.note() == null ? "" : req.note().replace("\"", "");
                yield store.recordCompletedOperation("DB_BACKUP_CHECK", "SUCCEEDED", now, now,
                        "{\"triggeredBy\":\"" + user.userId() + "\",\"note\":\"" + note + "\"}");
            }
            default -> throw new BusinessException(HttpStatus.BAD_REQUEST, "UNSUPPORTED_TASK",
                    "Tác vụ không được hỗ trợ: " + req.taskCode());
        };

        store.insertAuditEvent(user.userId(), "OPERATION_TRIGGERED", "operation_run", null,
                req.note() != null && !req.note().isBlank() ? req.note().trim() : "Kích hoạt thủ công " + req.taskCode(),
                "{\"taskCode\":\"" + req.taskCode() + "\",\"operationRunId\":" + runId + "}");
        return store.findOperationById(runId).orElseThrow();
    }

    @Transactional
    public List<AdminOpsDtos.AuditLogView> listAuditLogs(CurrentUser user, String action, String objectType,
                                                         boolean includeClinical, String supportReason, int limit) {
        requireAdmin(user);
        if (includeClinical) {
            if (supportReason == null || supportReason.isBlank()) {
                throw new BusinessException(HttpStatus.BAD_REQUEST, "SUPPORT_REASON_REQUIRED",
                        "Mặc định che dữ liệu lâm sàng. Bắt buộc nhập lý do hỗ trợ kỹ thuật khi mở khóa xem chi tiết.");
            }
            store.insertAuditEvent(user.userId(), "AUDIT_CLINICAL_VIEW", "audit_event", null,
                    supportReason.trim(), "{\"includeClinical\":true}");
        }
        return store.listAuditLogs(action, objectType, includeClinical, Math.max(1, Math.min(limit, 100)));
    }

    @Transactional(readOnly = true)
    public AdminOpsDtos.AdminOpsSummaryView getSummary(CurrentUser user) {
        requireAdmin(user);
        return store.summary();
    }

    private void requireAdmin(CurrentUser user) {
        if (user.role() != Role.ADMIN) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Chỉ Quản trị viên (ADMIN) mới có quyền truy cập");
        }
    }
}
