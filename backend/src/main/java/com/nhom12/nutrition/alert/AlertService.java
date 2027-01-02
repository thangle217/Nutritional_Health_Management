package com.nhom12.nutrition.alert;

import com.nhom12.nutrition.auth.CurrentUser;
import com.nhom12.nutrition.auth.Role;
import com.nhom12.nutrition.communication.NotificationOutboxService;
import com.nhom12.nutrition.communication.NotificationOutboxService.Channel;
import com.nhom12.nutrition.communication.NotificationOutboxService.Source;
import com.nhom12.nutrition.healthmetric.VitalKind;
import com.nhom12.nutrition.shared.error.BusinessException;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AlertService {

    private final AlertStore store;
    private final NotificationOutboxService notificationOutboxService;
    private final Clock clock;

    @Autowired
    public AlertService(AlertStore store, NotificationOutboxService notificationOutboxService) {
        this(store, notificationOutboxService, Clock.systemUTC());
    }

    AlertService(AlertStore store, Clock clock) {
        this(store, null, clock);
    }

    AlertService(AlertStore store, NotificationOutboxService notificationOutboxService, Clock clock) {
        this.store = store;
        this.notificationOutboxService = notificationOutboxService;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<AlertDtos.ThresholdRuleView> listThresholdRules(CurrentUser user, VitalKind kind, String status) {
        requireHeadDoctor(user);
        return store.listThresholdRules(kind, status);
    }

    @Transactional
    public AlertDtos.ThresholdRuleView createThresholdRule(CurrentUser user,
                                                           AlertDtos.CreateThresholdRuleRequest req) {
        requireHeadDoctor(user);
        if (req.kind() == VitalKind.WEIGHT) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_VITAL_KIND",
                    "Chỉ cấu hình ngưỡng cảnh báo Đỏ cho Huyết áp (BP) hoặc Đường huyết (GLUCOSE)");
        }
        String unit = req.unit().trim().toUpperCase(Locale.ROOT);
        if (req.kind() == VitalKind.BP && !"MMHG".equals(unit)) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_UNIT", "Ngưỡng huyết áp bắt buộc dùng MMHG");
        }
        if (req.kind() == VitalKind.GLUCOSE && !"MMOL_L".equals(unit) && !"MG_DL".equals(unit)) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_UNIT", "Ngưỡng đường huyết chỉ nhận MMOL_L hoặc MG_DL");
        }
        if (req.patientId() != null && req.conditionId() != null) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_SCOPE",
                    "Một quy tắc ngưỡng không thể đồng thời gắn cả bệnh nhân lẫn bệnh lý");
        }
        if ((req.conditionId() != null) != (req.conditionPriority() != null)) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_PRIORITY",
                    "Ngưỡng theo bệnh lý bắt buộc khai báo độ ưu tiên conditionPriority >= 1");
        }
        if (req.effectiveUntil() != null && !req.effectiveUntil().isAfter(req.effectiveFrom())) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_EFFECTIVE_RANGE",
                    "Thời điểm hết hiệu lực phải sau thời điểm bắt đầu hiệu lực");
        }

        String code = req.code().trim().toUpperCase(Locale.ROOT);
        int versionNo = store.nextRuleVersion(code);
        Instant now = clock.instant();
        String status = req.approveImmediately() ? "APPROVED" : "DRAFT";
        UUID approvedBy = req.approveImmediately() ? user.clinicianId() : null;
        Instant approvedAt = req.approveImmediately() ? now : null;

        UUID id = store.insertThresholdRule(
                code, versionNo, req.kind(), unit, req.contextCode().trim().toUpperCase(Locale.ROOT),
                req.patientId(), req.conditionId(), req.conditionPriority(),
                status, req.effectiveFrom(), req.effectiveUntil(), approvedBy, approvedAt, req.clauses()
        );
        store.insertAuditEvent(user.userId(), "THRESHOLD_RULE_CREATED", "threshold_rule", id,
                "Tạo ngưỡng " + code + " v" + versionNo + " (" + status + ")");
        return store.findThresholdRuleById(id).orElseThrow();
    }

    @Transactional
    public void retireThresholdRule(CurrentUser user, UUID ruleId) {
        requireHeadDoctor(user);
        int updated = store.retireThresholdRule(ruleId, user.clinicianId(), clock.instant());
        if (updated == 0) {
            throw new BusinessException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Không tìm thấy ngưỡng hoặc ngưỡng đã ngừng áp dụng");
        }
        store.insertAuditEvent(user.userId(), "THRESHOLD_RULE_RETIRED", "threshold_rule", ruleId, "Ngừng áp dụng ngưỡng");
    }

    @Transactional(readOnly = true)
    public List<AlertDtos.AlertView> listAlerts(CurrentUser user, String status, String type) {
        Instant now = clock.instant();
        if (user.role() == Role.DOCTOR) {
            requireClinician(user);
            return store.listAlertsForDoctor(user.clinicianId(), status, type, now);
        }
        if (user.role() == Role.HEAD_DOCTOR) {
            return store.listAllAlerts(status, type, now);
        }
        if (user.role() == Role.PATIENT && user.patientId() != null) {
            return store.listAlertsForPatient(user.patientId(), now);
        }
        throw new BusinessException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Không có quyền xem danh sách cảnh báo");
    }

    @Transactional(readOnly = true)
    public AlertDtos.AlertSummaryView getAlertSummary(CurrentUser user) {
        if (user.role() == Role.DOCTOR) {
            requireClinician(user);
            return store.doctorAlertSummary(user.clinicianId(), false, clock.instant());
        }
        if (user.role() == Role.HEAD_DOCTOR) {
            return store.doctorAlertSummary(user.clinicianId(), true, clock.instant());
        }
        throw new BusinessException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Chỉ bác sĩ/trưởng khoa được xem thống kê cảnh báo");
    }

    @Transactional
    public AlertDtos.AlertView acknowledgeAlert(CurrentUser user, UUID alertId) {
        requireDoctorOrHeadDoctor(user);
        Instant now = clock.instant();
        AlertDtos.AlertView alert = store.findAlertById(alertId, now)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Không tìm thấy cảnh báo"));
        enforceCaseOwnership(user, alert.patientId());
        if (alert.status() == AlertStatus.RESOLVED) {
            throw new BusinessException(HttpStatus.CONFLICT, "ALERT_ALREADY_RESOLVED", "Cảnh báo đã được giải quyết");
        }
        if (alert.status() == AlertStatus.ACKNOWLEDGED) {
            return alert;
        }
        Instant ackTime = now.isBefore(alert.occurredAt()) ? alert.occurredAt() : now;
        store.acknowledgeAlert(alertId, user.clinicianId(), user.userId(), ackTime);
        if (notificationOutboxService != null && alert.patientId() != null) {
            notificationOutboxService.enqueue(
                    alert.patientId(), Channel.IN_APP, "ALERT_ACKNOWLEDGED:" + alertId, Source.ALERT, alertId);
        }
        return store.findAlertById(alertId, clock.instant()).orElseThrow();
    }

    @Transactional
    public AlertDtos.AlertView resolveAlert(CurrentUser user, UUID alertId, AlertDtos.ResolveAlertRequest req) {
        requireDoctorOrHeadDoctor(user);
        if (req == null || req.resolution() == null || req.resolution().isBlank()) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "RESOLUTION_REQUIRED",
                    "Bắt buộc nhập kết luận xử lý khi giải quyết cảnh báo");
        }
        Instant now = clock.instant();
        AlertDtos.AlertView alert = store.findAlertById(alertId, now)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Không tìm thấy cảnh báo"));
        enforceCaseOwnership(user, alert.patientId());
        if (alert.status() == AlertStatus.RESOLVED) {
            throw new BusinessException(HttpStatus.CONFLICT, "ALERT_ALREADY_RESOLVED", "Cảnh báo đã được giải quyết trước đó");
        }
        Instant minTime = alert.acknowledgedAt() != null ? alert.acknowledgedAt() : alert.occurredAt();
        Instant resolveTime = now.isBefore(minTime) ? minTime : now;
        store.resolveAlert(alertId, user.clinicianId(), user.userId(), req.resolution().trim(), resolveTime);
        if (notificationOutboxService != null && alert.patientId() != null) {
            notificationOutboxService.enqueue(
                    alert.patientId(), Channel.IN_APP, "ALERT_RESOLVED:" + alertId, Source.ALERT, alertId);
        }
        return store.findAlertById(alertId, clock.instant()).orElseThrow();
    }

    private void requireHeadDoctor(CurrentUser user) {
        if (user.role() != Role.HEAD_DOCTOR || user.clinicianId() == null) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Chỉ Trưởng khoa mới được cấu hình ngưỡng cảnh báo");
        }
    }

    private void requireClinician(CurrentUser user) {
        if (user.clinicianId() == null) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Tài khoản không gắn hồ sơ bác sĩ");
        }
    }

    private void requireDoctorOrHeadDoctor(CurrentUser user) {
        if ((user.role() != Role.DOCTOR && user.role() != Role.HEAD_DOCTOR) || user.clinicianId() == null) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Chỉ bác sĩ phụ trách hoặc trưởng khoa được xử lý cảnh báo");
        }
    }

    private void enforceCaseOwnership(CurrentUser user, UUID patientId) {
        if (user.role() == Role.DOCTOR && !store.isDoctorAssignedToPatient(user.clinicianId(), patientId)) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Bạn không phụ trách bệnh nhân này");
        }
    }
}
