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
        HealthMetricStore.ActiveAssignment activeAssignment = store.findActiveAssignment(patientId).orElse(null);
        if (activeAssignment != null && "PAUSED".equals(activeAssignment.status())) {
            throw new BusinessException(HttpStatus.CONFLICT, "ASSIGNMENT_PAUSED",
                    "Ca theo dõi đang trong thời gian tạm dừng. Bạn không cần ghi sinh hiệu bắt buộc cho đến khi được phục hồi theo dõi.");
        }
        if (activeAssignment == null || !"TRACKING".equals(activeAssignment.status())) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "PORTAL_LIMITED",
                    "Chức năng này chỉ mở khi hồ sơ tiếp nhận đã được duyệt và phân công bác sĩ theo dõi.");
        }
        String unit = req.unit().trim().toUpperCase(Locale.ROOT);
        String contextCode = req.contextCode().trim().toUpperCase(Locale.ROOT);

        validateVitalInput(req.kind(), unit, req.value1(), req.value2(), req.recordedHeightCm());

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
                req.kind(), unit, req.value1(), req.value2(), rules);

        UUID assessmentId = store.insertVitalAssessment(
                measurementId, patientId, eval.ruleId(), eval.state(), eval.matchedClauses());

        boolean emergency = ThresholdEvaluator.isEmergencyCritical(req.kind(), unit, req.value1(), req.value2());
        if ("RED".equals(eval.state()) || emergency) {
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
        if (!store.hasAnyAssignment(user.patientId())) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "PORTAL_LIMITED",
                    "Chức năng này chỉ mở khi hồ sơ tiếp nhận đã được duyệt và phân công bác sĩ theo dõi.");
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

    @Transactional(readOnly = true)
    public VitalDtos.ProgressResponse getPatientProgress(CurrentUser user, UUID requestedPatientId, int days) {
        if (user.role() != Role.DOCTOR && user.role() != Role.HEAD_DOCTOR) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Chỉ bác sĩ hoặc trưởng khoa được xem tiến trình bệnh nhân");
        }
        UUID patientId = resolveReadablePatient(user, requestedPatientId);
        int boundedDays = Math.max(7, Math.min(days, 90));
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
        validateVitalInput(kind, unit, value1, value2, null);
    }

    public static void validateVitalInput(VitalKind kind, String unit, BigDecimal value1, BigDecimal value2,
                                          BigDecimal recordedHeightCm) {
        if (value1 == null || value1.signum() <= 0) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_VALUE", "Giá trị đo phải lớn hơn 0");
        }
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
                if (value1.compareTo(new BigDecimal("50")) < 0 || value1.compareTo(new BigDecimal("300")) > 0) {
                    throw new BusinessException(HttpStatus.BAD_REQUEST, "OUT_OF_PHYSIOLOGICAL_RANGE",
                            "Huyết áp tâm thu (Systolic) phải nằm trong khoảng 50–300 mmHg");
                }
                if (value2.compareTo(new BigDecimal("30")) < 0 || value2.compareTo(new BigDecimal("200")) > 0) {
                    throw new BusinessException(HttpStatus.BAD_REQUEST, "OUT_OF_PHYSIOLOGICAL_RANGE",
                            "Huyết áp tâm trương (Diastolic) phải nằm trong khoảng 30–200 mmHg");
                }
                if (value1.compareTo(value2) <= 0) {
                    throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_BP_PAIR",
                            "Huyết áp tâm thu (Systolic) phải lớn hơn tâm trương (Diastolic)");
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
                if ("MMOL_L".equals(unit)
                        && (value1.compareTo(new BigDecimal("1.0")) < 0 || value1.compareTo(new BigDecimal("40.0")) > 0)) {
                    throw new BusinessException(HttpStatus.BAD_REQUEST, "OUT_OF_PHYSIOLOGICAL_RANGE",
                            "Đường huyết (mmol/L) phải nằm trong khoảng 1.0–40.0 mmol/L");
                }
                if ("MG_DL".equals(unit)
                        && (value1.compareTo(new BigDecimal("18")) < 0 || value1.compareTo(new BigDecimal("720")) > 0)) {
                    throw new BusinessException(HttpStatus.BAD_REQUEST, "OUT_OF_PHYSIOLOGICAL_RANGE",
                            "Đường huyết (mg/dL) phải nằm trong khoảng 18–720 mg/dL");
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
                if (value1.compareTo(new BigDecimal("10")) < 0 || value1.compareTo(new BigDecimal("350")) > 0) {
                    throw new BusinessException(HttpStatus.BAD_REQUEST, "OUT_OF_PHYSIOLOGICAL_RANGE",
                            "Cân nặng phải nằm trong khoảng 10–350 kg");
                }
                if (recordedHeightCm != null
                        && (recordedHeightCm.compareTo(new BigDecimal("50")) < 0
                        || recordedHeightCm.compareTo(new BigDecimal("250")) > 0)) {
                    throw new BusinessException(HttpStatus.BAD_REQUEST, "OUT_OF_PHYSIOLOGICAL_RANGE",
                            "Chiều cao phải nằm trong khoảng 50–250 cm");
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
            if (!store.hasAnyAssignment(user.patientId())) {
                throw new BusinessException(HttpStatus.FORBIDDEN, "PORTAL_LIMITED",
                        "Chức năng này chỉ mở khi hồ sơ tiếp nhận đã được duyệt và phân công bác sĩ theo dõi.");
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
