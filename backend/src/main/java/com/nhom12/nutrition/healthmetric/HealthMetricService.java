package com.nhom12.nutrition.healthmetric;

import com.nhom12.nutrition.auth.CurrentUser;
import com.nhom12.nutrition.auth.Role;
import com.nhom12.nutrition.shared.error.BusinessException;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class HealthMetricService {

    private static final Logger log = LoggerFactory.getLogger(HealthMetricService.class);
    public static final String MEDICAL_DISCLAIMER = "Cảnh báo theo ngưỡng cấu hình, không phải chẩn đoán y khoa.";

    private final HealthMetricStore store;
    private final Clock clock;

    @Autowired
    public HealthMetricService(HealthMetricStore store) {
        this(store, Clock.systemUTC());
    }

    HealthMetricService(HealthMetricStore store, Clock clock) {
        this.store = store;
        this.clock = clock;
    }

    @Transactional
    public VitalDtos.VitalMeasurementView recordMeasurement(CurrentUser user, VitalDtos.CreateVitalRequest req) {
        if (user.role() != Role.PATIENT || user.patientId() == null) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Chỉ bệnh nhân được tự ghi nhận chỉ số sức khỏe");
        }
        UUID patientId = user.patientId();
        String unit = req.unit().trim().toUpperCase(Locale.ROOT);
        String contextCode = req.contextCode().trim().toUpperCase(Locale.ROOT);

        validateVitalInput(req.kind(), unit, req.value1(), req.value2());

        if (req.replacesId() != null && !store.measurementBelongsToPatient(req.replacesId(), patientId)) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_REPLACEMENT",
                    "Bản ghi gốc cần thay thế không tồn tại hoặc không thuộc về bạn");
        }

        BigDecimal heightCm = null;
        if (req.kind() == VitalKind.WEIGHT) {
            heightCm = req.recordedHeightCm() != null
                    ? req.recordedHeightCm()
                    : store.findPatientHeightCm(patientId).orElse(null);
        }

        UUID measurementId = store.insertMeasurement(
                patientId, req.kind(), req.measuredAt(), unit, contextCode,
                req.value1(), req.value2(), heightCm, req.replacesId()
        );

        List<ThresholdEvaluator.RuleCandidate> rules = req.kind() == VitalKind.WEIGHT
                ? List.of()
                : store.findApplicableRules(patientId, req.kind(), unit, contextCode, req.measuredAt());

        ThresholdEvaluator.EvaluationResult eval = ThresholdEvaluator.evaluate(
                req.kind(), req.value1(), req.value2(), rules);

        UUID assessmentId = store.insertVitalAssessment(
                measurementId, patientId, eval.ruleId(), eval.state(), eval.matchedClauses());

        if ("RED".equals(eval.state())) {
            HealthMetricStore.ActiveAssignment assignment = store.findActiveAssignment(patientId).orElse(null);
            Instant now = clock.instant();
            UUID alertId = store.createRedAlert(
                    patientId,
                    assignment != null ? assignment.id() : null,
                    assessmentId,
                    user.userId(),
                    now
            );
            // Checklist rule: Email/notification delivery failure must NEVER lose vital_measurement!
            try {
                store.queueRedAlertNotifications(assignment != null ? assignment.doctorId() : null, alertId);
            } catch (RuntimeException ex) {
                log.warn("Không thể xếp hàng thông báo cảnh báo Đỏ cho alertId={}: {}", alertId, ex.getMessage());
            }
        }

        return store.findMeasurementById(measurementId).orElseThrow();
    }

    @Transactional(readOnly = true)
    public List<VitalDtos.VitalMeasurementView> listMeasurements(CurrentUser user, UUID requestedPatientId,
                                                                 VitalKind kind, int limit) {
        UUID patientId = resolveReadablePatient(user, requestedPatientId);
        int boundedLimit = Math.max(1, Math.min(limit, 100));
        return store.listMeasurements(patientId, kind, boundedLimit);
    }

    @Transactional(readOnly = true)
    public VitalDtos.ProgressResponse getMyProgress(CurrentUser user, int days) {
        if (user.role() != Role.PATIENT || user.patientId() == null) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Chỉ bệnh nhân mới xem được biểu đồ cá nhân tại endpoint này");
        }
        int boundedDays = Math.max(7, Math.min(days, 90));
        UUID patientId = user.patientId();
        return new VitalDtos.ProgressResponse(
                patientId,
                MEDICAL_DISCLAIMER,
                store.listWeightSeries(patientId, boundedDays),
                store.listBpSeries(patientId, boundedDays),
                store.listGlucoseSeries(patientId, boundedDays),
                store.listNutritionSeries(patientId, boundedDays)
        );
    }

    public static void validateVitalInput(VitalKind kind, String unit, BigDecimal value1, BigDecimal value2) {
        switch (kind) {
            case BP -> {
                if (!"MMHG".equals(unit)) {
                    throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_UNIT",
                            "Huyết áp bắt buộc dùng đơn vị MMHG");
                }
                if (value2 == null) {
                    throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_BP_PAIR",
                            "Huyết áp bắt buộc nhập đủ cặp Tâm thu (Systolic) và Tâm trương (Diastolic)");
                }
                if (value1.compareTo(value2) < 0) {
                    throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_BP_PAIR",
                            "Huyết áp tâm thu (Systolic) phải lớn hơn hoặc bằng tâm trương (Diastolic)");
                }
            }
            case GLUCOSE -> {
                if (!"MMOL_L".equals(unit) && !"MG_DL".equals(unit)) {
                    throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_UNIT",
                            "Đường huyết chỉ chấp nhận đơn vị MMOL_L hoặc MG_DL");
                }
                if (value2 != null) {
                    throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_GLUCOSE_VALUE",
                            "Đường huyết chỉ gồm 1 giá trị đo");
                }
            }
            case WEIGHT -> {
                if (!"KG".equals(unit)) {
                    throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_UNIT",
                            "Cân nặng bắt buộc dùng đơn vị KG");
                }
                if (value2 != null) {
                    throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_WEIGHT_VALUE",
                            "Cân nặng chỉ gồm 1 giá trị đo");
                }
            }
        }
    }

    private UUID resolveReadablePatient(CurrentUser user, UUID requestedPatientId) {
        if (user.role() == Role.PATIENT) {
            if (user.patientId() == null) {
                throw new BusinessException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Không tìm thấy hồ sơ bệnh nhân");
            }
            if (requestedPatientId != null && !requestedPatientId.equals(user.patientId())) {
                throw new BusinessException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Không có quyền xem chỉ số bệnh nhân khác");
            }
            return user.patientId();
        }
        if (requestedPatientId == null) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "PATIENT_ID_REQUIRED", "Cần truyền patientId");
        }
        if (user.role() == Role.DOCTOR) {
            if (user.clinicianId() == null || !store.isDoctorAssignedToPatient(user.clinicianId(), requestedPatientId)) {
                throw new BusinessException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Bạn không phụ trách bệnh nhân này");
            }
            return requestedPatientId;
        }
        if (user.role() == Role.HEAD_DOCTOR) {
            return requestedPatientId;
        }
        throw new BusinessException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Không có quyền xem chỉ số sức khỏe");
    }
}
