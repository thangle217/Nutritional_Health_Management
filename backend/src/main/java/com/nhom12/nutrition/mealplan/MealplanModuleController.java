package com.nhom12.nutrition.mealplan;

import com.nhom12.nutrition.auth.CurrentUser;
import com.nhom12.nutrition.auth.Role;
import com.nhom12.nutrition.auth.SecurityContextHelper;
import com.nhom12.nutrition.communication.NotificationOutboxService;
import com.nhom12.nutrition.communication.NotificationOutboxService.Channel;
import com.nhom12.nutrition.communication.NotificationOutboxService.Source;
import com.nhom12.nutrition.shared.error.BusinessException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.sql.ResultSet;
import org.springframework.dao.EmptyResultDataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
public class MealplanModuleController {
    private final JdbcTemplate jdbc;
    private final PrescriptionProcedureService procedures;
    private final NotificationOutboxService outbox;
    public MealplanModuleController(JdbcTemplate jdbc, PrescriptionProcedureService procedures, NotificationOutboxService outbox) {
        this.jdbc = jdbc;
        this.procedures = procedures;
        this.outbox = outbox;
    }

    @GetMapping("/meal-plan-templates")
    public List<TemplateResponse> templates(@RequestParam(required = false) String status) {
        require(Role.DOCTOR, Role.HEAD_DOCTOR);
        String sql = (status == null || status.isBlank())
                ? "SELECT id, template_id, version_no, name, status, review_note FROM nutrition.meal_template_version WHERE status IN ('IN_REVIEW','PUBLISHED') ORDER BY name, version_no DESC"
                : ("ALL".equalsIgnoreCase(status)
                        ? "SELECT id, template_id, version_no, name, status, review_note FROM nutrition.meal_template_version ORDER BY name, version_no DESC"
                        : "SELECT id, template_id, version_no, name, status, review_note FROM nutrition.meal_template_version WHERE status = ? ORDER BY name, version_no DESC");

        List<TemplateResponse> headers = (status == null || status.isBlank() || "ALL".equalsIgnoreCase(status))
                ? jdbc.query(sql, (rs, rowNum) -> new TemplateResponse(
                        rs.getObject("id", UUID.class),
                        rs.getObject("template_id", UUID.class),
                        rs.getInt("version_no"),
                        rs.getString("name"),
                        rs.getString("status"),
                        rs.getString("review_note"),
                        List.of()))
                : jdbc.query(sql, (rs, rowNum) -> new TemplateResponse(
                        rs.getObject("id", UUID.class),
                        rs.getObject("template_id", UUID.class),
                        rs.getInt("version_no"),
                        rs.getString("name"),
                        rs.getString("status"),
                        rs.getString("review_note"),
                        List.of()), status);

        if (headers.isEmpty()) return headers;

        Map<UUID, List<TemplateItemDetail>> itemsByVersion = new LinkedHashMap<>();
        jdbc.query("""
                SELECT mti.id, mti.template_version_id, mti.day_offset, mti.slot::text AS slot,
                       mti.food_version_id, fv.name AS food_name, mti.quantity, mti.unit
                FROM nutrition.meal_template_item mti
                JOIN nutrition.food_version fv ON fv.id = mti.food_version_id
                ORDER BY mti.day_offset ASC, mti.slot ASC, fv.name ASC
                """, rs -> {
            UUID verId = rs.getObject("template_version_id", UUID.class);
            itemsByVersion.computeIfAbsent(verId, k -> new ArrayList<>())
                    .add(new TemplateItemDetail(
                            rs.getObject("id", UUID.class),
                            verId,
                            rs.getInt("day_offset"),
                            rs.getString("slot"),
                            rs.getObject("food_version_id", UUID.class),
                            rs.getString("food_name"),
                            rs.getBigDecimal("quantity"),
                            rs.getString("unit")));
        });

        return headers.stream()
                .map(h -> new TemplateResponse(
                        h.id(), h.templateId(), h.versionNo(), h.name(), h.status(), h.reviewNote(),
                        itemsByVersion.getOrDefault(h.id(), List.of())))
                .toList();
    }

    @PostMapping("/meal-plan-templates/{versionId}/items")
    @Transactional
    public TemplateItemResponse addTemplateItem(@PathVariable UUID versionId, @Valid @RequestBody TemplateItemRequest r) {
        require(Role.DOCTOR, Role.HEAD_DOCTOR);
        if (r.dayOffset() < 0 || r.dayOffset() > 29) throw bad("INVALID_DAY_OFFSET", "Ngày mẫu phải nằm trong khoảng 0 đến 29");
        if (!List.of("BREAKFAST", "AM_SNACK", "LUNCH", "PM_SNACK", "DINNER", "EVENING_SNACK").contains(r.slot())) {
            throw bad("INVALID_MEAL_SLOT", "Khung bữa không hợp lệ");
        }
        String status = jdbc.queryForObject("SELECT status FROM nutrition.meal_template_version WHERE id=?", String.class, versionId);
        if (!"IN_REVIEW".equals(status)) throw bad("TEMPLATE_NOT_EDITABLE", "Chỉ được sửa thực đơn đang chờ duyệt");
        UUID id = UUID.randomUUID();
        jdbc.update("""
                INSERT INTO nutrition.meal_template_item(id, template_version_id, day_offset, slot,
                                                         food_version_id, quantity, unit)
                VALUES (?, ?, ?, ?::nutrition.meal_slot, ?, ?, ?)
                """, id, versionId, r.dayOffset(), r.slot(), r.foodVersionId(), r.quantity(), r.unit());
        return jdbc.query("""
                SELECT id, template_version_id, day_offset, slot, food_version_id, quantity, unit
                FROM nutrition.meal_template_item WHERE id=?
                """, rs -> { if (!rs.next()) throw bad("TEMPLATE_ITEM_NOT_FOUND", "Không tìm thấy món trong thực đơn");
                    return new TemplateItemResponse(rs.getObject("id", UUID.class), rs.getObject("template_version_id", UUID.class),
                            rs.getInt("day_offset"), rs.getString("slot"), rs.getObject("food_version_id", UUID.class),
                            rs.getBigDecimal("quantity"), rs.getString("unit")); }, id);
    }

    @DeleteMapping("/meal-plan-templates/{versionId}/items/{itemId}")
    @Transactional
    public void deleteTemplateItem(@PathVariable UUID versionId, @PathVariable UUID itemId) {
        require(Role.DOCTOR, Role.HEAD_DOCTOR);
        String status;
        try {
            status = jdbc.queryForObject("SELECT status FROM nutrition.meal_template_version WHERE id=?", String.class, versionId);
        } catch (EmptyResultDataAccessException ex) {
            throw new BusinessException(HttpStatus.NOT_FOUND, "TEMPLATE_NOT_FOUND", "Không tìm thấy thực đơn mẫu");
        }
        if (!"IN_REVIEW".equals(status)) throw bad("TEMPLATE_NOT_EDITABLE", "Chỉ được xóa món khỏi thực đơn đang chờ duyệt");
        int deleted = jdbc.update("DELETE FROM nutrition.meal_template_item WHERE id=? AND template_version_id=?", itemId, versionId);
        if (deleted == 0) throw new BusinessException(HttpStatus.NOT_FOUND, "TEMPLATE_ITEM_NOT_FOUND", "Không tìm thấy món trong thực đơn mẫu");
    }

    @PostMapping("/meal-plan-templates")
    @Transactional
    public Map<String,Object> createTemplate(@Valid @RequestBody TemplateRequest r) {
        CurrentUser u=require(Role.DOCTOR,Role.HEAD_DOCTOR);
        UUID template=UUID.randomUUID(), version=UUID.randomUUID();
        jdbc.update("INSERT INTO nutrition.meal_template(id) VALUES (?)",template);
        jdbc.update("INSERT INTO nutrition.meal_template_version(id,template_id,version_no,name,status,proposed_by) VALUES (?,?,1,?,'IN_REVIEW',?)",version,template,r.name(),u.clinicianId());
        if (u.role() == Role.DOCTOR) {
            notifyActiveHeadDoctors(version, "TEMPLATE_PROPOSED:" + version);
        }
        return jdbc.queryForMap("SELECT * FROM nutrition.meal_template_version WHERE id=?",version);
    }

    @PostMapping("/meal-plan-templates/{versionId}/review")
    public Map<String,Object> reviewTemplate(@PathVariable UUID versionId,@Valid @RequestBody ReviewRequest r) {
        CurrentUser u=require(Role.HEAD_DOCTOR);
        if (!List.of("PUBLISHED","REJECTED").contains(r.result())) throw bad("INVALID_REVIEW","Kết quả duyệt không hợp lệ");
        if ("REJECTED".equals(r.result()) && (r.note() == null || r.note().isBlank())) {
            throw bad("REASON_REQUIRED", "Từ chối thực đơn mẫu bắt buộc nhập ghi chú/lý do");
        }
        Map<String,Object> v;
        try {
            v = jdbc.queryForMap("SELECT * FROM nutrition.meal_template_version WHERE id=?", versionId);
        } catch (EmptyResultDataAccessException ex) {
            throw new BusinessException(HttpStatus.NOT_FOUND, "TEMPLATE_NOT_FOUND", "Không tìm thấy thực đơn mẫu");
        }
        if (!"IN_REVIEW".equals(v.get("status"))) {
            throw new BusinessException(HttpStatus.CONFLICT, "TEMPLATE_NOT_IN_REVIEW",
                    "Chỉ có thể duyệt thực đơn mẫu đang ở trạng thái Chờ duyệt");
        }
        if("PUBLISHED".equals(r.result())) jdbc.update("UPDATE nutrition.meal_template_version SET status='SUPERSEDED' WHERE template_id=? AND status='PUBLISHED'",v.get("template_id"));
        jdbc.update("UPDATE nutrition.meal_template_version SET status=?,reviewed_by=?,reviewed_at=now(),review_note=? WHERE id=?",r.result(),u.clinicianId(),r.note()==null?null:r.note().trim(),versionId);
        UUID proposedBy = (UUID) v.get("proposed_by");
        if (proposedBy != null && !proposedBy.equals(u.clinicianId())) {
            String key = ("PUBLISHED".equals(r.result()) ? "TEMPLATE_APPROVED:" : "TEMPLATE_REJECTED:") + versionId;
            outbox.enqueue(proposedBy, Channel.IN_APP, key, Source.WORKFLOW, versionId);
        }
        return jdbc.queryForMap("SELECT * FROM nutrition.meal_template_version WHERE id=?",versionId);
    }

    @GetMapping("/prescriptions")
    public List<PrescriptionSummaryResponse> listPrescriptions() {
        CurrentUser u = require(Role.DOCTOR, Role.HEAD_DOCTOR);
        String baseSql = """
                SELECT p.id AS prescription_id, pv.id AS version_id, pv.version_no,
                       p.patient_id, pu.full_name AS patient_name, pt.patient_code,
                       p.assignment_id, p.period_start, p.period_end,
                       p.status AS prescription_status, pv.status AS version_status,
                       pv.target_kcal, pv.protein_percent, pv.carb_percent, pv.fat_percent, pv.water_ml
                FROM nutrition.prescription p
                JOIN nutrition.patient pt ON pt.id = p.patient_id
                JOIN nutrition.app_user pu ON pu.id = p.patient_id
                JOIN nutrition.assignment a ON a.id = p.assignment_id
                JOIN LATERAL (
                    SELECT * FROM nutrition.prescription_version
                    WHERE prescription_id = p.id
                    ORDER BY version_no DESC LIMIT 1
                ) pv ON true
                """;
        if (u.role() == Role.DOCTOR) {
            return jdbc.query(baseSql + " WHERE a.doctor_id = ? AND a.ended_at IS NULL ORDER BY p.created_at DESC",
                    this::mapPrescriptionSummary, u.clinicianId());
        }
        return jdbc.query(baseSql + " ORDER BY p.created_at DESC LIMIT 50", this::mapPrescriptionSummary);
    }

    @GetMapping("/prescriptions/versions/{versionId}/details")
    public PrescriptionVersionDetailResponse versionDetails(@PathVariable UUID versionId) {
        CurrentUser u = require(Role.DOCTOR, Role.HEAD_DOCTOR);
        requirePrescriptionAccess(prescriptionIdForVersion(versionId), u);
        Map<String, Object> ver;
        try {
            ver = jdbc.queryForMap("""
                    SELECT pv.id, pv.patient_id, pv.effective_on, pv.through_date, pv.status,
                           pv.target_kcal, pv.protein_percent, pv.carb_percent, pv.fat_percent, pv.water_ml
                    FROM nutrition.prescription_version pv WHERE pv.id = ?
                    """, versionId);
        } catch (EmptyResultDataAccessException ex) {
            throw new BusinessException(HttpStatus.NOT_FOUND, "PRESCRIPTION_VERSION_NOT_FOUND", "Không tìm thấy phiên bản phiếu chỉ định");
        }
        List<PrescriptionDayView> days = jdbc.query("""
                SELECT id, plan_date, note
                FROM nutrition.prescription_day
                WHERE version_id = ?
                ORDER BY plan_date ASC
                """, (rs, rowNum) -> new PrescriptionDayView(
                rs.getObject("id", UUID.class),
                rs.getObject("plan_date", LocalDate.class),
                rs.getString("note")), versionId);
        List<PrescriptionItemView> items = jdbc.query("""
                SELECT pi.id, pi.day_id, pi.slot::text AS slot, pi.food_version_id, fv.name AS food_name,
                       pi.quantity, pi.unit, pi.warning_code, pi.warning_reason, pi.patient_instruction,
                       fv.base_unit, fv.base_quantity, fv.kcal, fv.protein_g, fv.carb_g, fv.fat_g,
                       fv.sugar_g, fv.sodium_mg, fv.glycemic_index, fuc.to_base_unit
                FROM nutrition.prescription_item pi
                JOIN nutrition.prescription_day pd ON pd.id = pi.day_id
                JOIN nutrition.food_version fv ON fv.id = pi.food_version_id
                LEFT JOIN nutrition.food_unit_conversion fuc
                  ON fuc.food_version_id = fv.id AND lower(fuc.unit_name) = lower(pi.unit)
                WHERE pd.version_id = ?
                ORDER BY pd.plan_date ASC, pi.slot ASC
                """, (rs, rowNum) -> {
            BigDecimal qty = rs.getBigDecimal("quantity");
            String itemUnit = rs.getString("unit");
            String baseUnit = rs.getString("base_unit");
            BigDecimal baseQty = rs.getBigDecimal("base_quantity");
            BigDecimal conv = rs.getBigDecimal("to_base_unit");
            BigDecimal factor = BigDecimal.ONE;
            if (baseQty != null && baseQty.signum() > 0 && qty != null) {
                BigDecimal inBase = (itemUnit != null && itemUnit.equalsIgnoreCase(baseUnit))
                        ? qty
                        : (conv != null ? qty.multiply(conv) : qty);
                factor = inBase.divide(baseQty, 6, RoundingMode.HALF_UP);
            }
            return new PrescriptionItemView(
                    rs.getObject("id", UUID.class),
                    rs.getObject("day_id", UUID.class),
                    rs.getString("slot"),
                    rs.getObject("food_version_id", UUID.class),
                    rs.getString("food_name"),
                    qty,
                    itemUnit,
                    rs.getString("warning_code"),
                    rs.getString("warning_reason"),
                    rs.getString("patient_instruction"),
                    scaleNutrition(rs.getBigDecimal("kcal"), factor),
                    scaleNutrition(rs.getBigDecimal("protein_g"), factor),
                    scaleNutrition(rs.getBigDecimal("carb_g"), factor),
                    scaleNutrition(rs.getBigDecimal("fat_g"), factor),
                    scaleNutrition(rs.getBigDecimal("sugar_g"), factor),
                    scaleNutrition(rs.getBigDecimal("sodium_mg"), factor),
                    rs.getBigDecimal("glycemic_index"));
        }, versionId);
        return new PrescriptionVersionDetailResponse(
                versionId,
                (UUID) ver.get("patient_id"),
                ((java.sql.Date) ver.get("effective_on")).toLocalDate(),
                ((java.sql.Date) ver.get("through_date")).toLocalDate(),
                (String) ver.get("status"),
                (BigDecimal) ver.get("target_kcal"),
                (BigDecimal) ver.get("protein_percent"),
                (BigDecimal) ver.get("carb_percent"),
                (BigDecimal) ver.get("fat_percent"),
                ((Number) ver.get("water_ml")).intValue(),
                days,
                items);
    }

    private PrescriptionSummaryResponse mapPrescriptionSummary(ResultSet rs, int rowNum) throws java.sql.SQLException {
        return new PrescriptionSummaryResponse(
                rs.getObject("prescription_id", UUID.class),
                rs.getObject("version_id", UUID.class),
                rs.getInt("version_no"),
                rs.getObject("patient_id", UUID.class),
                rs.getString("patient_name"),
                rs.getObject("patient_code", Long.class),
                rs.getObject("assignment_id", UUID.class),
                rs.getObject("period_start", LocalDate.class),
                rs.getObject("period_end", LocalDate.class),
                rs.getString("prescription_status"),
                rs.getString("version_status"),
                rs.getBigDecimal("target_kcal"),
                rs.getBigDecimal("protein_percent"),
                rs.getBigDecimal("carb_percent"),
                rs.getBigDecimal("fat_percent"),
                rs.getInt("water_ml")
        );
    }

    @PostMapping("/prescriptions")
    @Transactional
    public PrescriptionResponse createPrescription(@Valid @RequestBody PrescriptionRequest r) {
        CurrentUser u=require(Role.DOCTOR,Role.HEAD_DOCTOR);
        PrescriptionRules.validatePeriod(r.start(), r.end()); PrescriptionRules.validateMacros(r.proteinPercent(), r.carbPercent(), r.fatPercent());
        if(r.targetKcal().signum()<=0) throw bad("TARGET_KCAL_REQUIRED","Mục tiêu kcal phải lớn hơn 0");
        Integer owned=jdbc.queryForObject("SELECT count(*) FROM nutrition.assignment WHERE id=? AND doctor_id=? AND status='TRACKING'",Integer.class,r.assignmentId(),u.clinicianId());
        if(u.role()==Role.DOCTOR && (owned==null || owned==0)) throw forbidden();
        UUID prescription=UUID.randomUUID(), version=UUID.randomUUID();
        UUID patientId=jdbc.queryForObject("SELECT patient_id FROM nutrition.assignment WHERE id=?",UUID.class,r.assignmentId());
        jdbc.update("INSERT INTO nutrition.prescription(id,patient_id,assignment_id,created_by,period_start,period_end) VALUES (?,?,?,?,?,?)",prescription,patientId,r.assignmentId(),u.clinicianId(),r.start(),r.end());
        jdbc.update("""
                INSERT INTO nutrition.prescription_version(
                    id, prescription_id, patient_id, version_no,
                    effective_on, through_date, target_kcal,
                    protein_percent, carb_percent, fat_percent,
                    water_ml, avoid_food_notes, patient_instruction,
                    change_reason, created_by
                )
                VALUES (?,?,?,1,?,?,?,?,?,?,?,?,?,?,?)
                """,
                version, prescription, patientId, r.start(), r.end(),
                r.targetKcal(), r.proteinPercent(), r.carbPercent(), r.fatPercent(),
                r.waterMl(), r.avoidFoodNotes(), r.patientInstruction(), null, u.clinicianId());
        return jdbc.query("""
                SELECT pv.id, pv.prescription_id, pv.patient_id, pv.version_no,
                       pv.effective_on, pv.through_date, pv.target_kcal,
                       pv.protein_percent, pv.carb_percent, pv.fat_percent,
                       pv.water_ml, pv.status
                FROM nutrition.prescription_version pv WHERE pv.id=?""",
                rs -> { if (!rs.next()) throw bad("PRESCRIPTION_VERSION_NOT_FOUND", "Không tìm thấy phiếu vừa tạo");
                    return new PrescriptionResponse(rs.getObject("id", UUID.class), rs.getObject("prescription_id", UUID.class),
                            rs.getObject("patient_id", UUID.class), rs.getInt("version_no"),
                            rs.getObject("effective_on", LocalDate.class), rs.getObject("through_date", LocalDate.class),
                            rs.getBigDecimal("target_kcal"), rs.getBigDecimal("protein_percent"),
                            rs.getBigDecimal("carb_percent"), rs.getBigDecimal("fat_percent"),
                            rs.getInt("water_ml"), rs.getString("status")); }, version);
    }

    @PostMapping("/prescriptions/{id}/versions")
    @Transactional
    public Map<String,Object> createVersion(@PathVariable UUID id,@Valid @RequestBody VersionRequest r) {
        CurrentUser u=require(Role.DOCTOR,Role.HEAD_DOCTOR);
        PrescriptionRules.validateMacros(r.proteinPercent(), r.carbPercent(), r.fatPercent());
        if(r.targetKcal().signum()<=0) throw bad("TARGET_KCAL_REQUIRED","Mục tiêu kcal phải lớn hơn 0");
        Map<String,Object> p=jdbc.queryForMap("SELECT * FROM nutrition.prescription WHERE id=?",id);
        if(u.role()==Role.DOCTOR && !u.clinicianId().equals(jdbc.queryForObject("SELECT doctor_id FROM nutrition.assignment WHERE id=?",UUID.class,p.get("assignment_id")))) throw forbidden();
        LocalDate today = LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"));
        LocalDate periodStart = jdbc.queryForObject("SELECT period_start FROM nutrition.prescription WHERE id=?", LocalDate.class, id);
        LocalDate periodEnd = jdbc.queryForObject("SELECT period_end FROM nutrition.prescription WHERE id=?", LocalDate.class, id);
        PrescriptionRules.validateAdjustmentRange(r.effectiveOn(), r.throughDate(), today, periodStart, periodEnd);
        Integer n=jdbc.queryForObject("SELECT COALESCE(MAX(version_no),0)+1 FROM nutrition.prescription_version WHERE prescription_id=?",Integer.class,id);
        UUID version=UUID.randomUUID();
        jdbc.update("""
                INSERT INTO nutrition.prescription_version(
                    id, prescription_id, patient_id, version_no,
                    effective_on, through_date, target_kcal,
                    protein_percent, carb_percent, fat_percent,
                    water_ml, change_reason, created_by
                )
                VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)
                """,
                version, id, p.get("patient_id"), n,
                r.effectiveOn(), r.throughDate(), r.targetKcal(),
                r.proteinPercent(), r.carbPercent(), r.fatPercent(),
                r.waterMl(), r.changeReason(), u.clinicianId());
        return jdbc.queryForMap("SELECT * FROM nutrition.prescription_version WHERE id=?",version);
    }

    @GetMapping("/prescriptions/versions/{versionId}/food-safety")
    public List<FoodSafetyAlertView> foodSafety(@PathVariable UUID versionId) {
        CurrentUser u = require(Role.DOCTOR, Role.HEAD_DOCTOR);
        requirePrescriptionAccess(prescriptionIdForVersion(versionId), u);
        UUID patientId;
        try {
            patientId = jdbc.queryForObject("SELECT patient_id FROM nutrition.prescription_version WHERE id=?", UUID.class, versionId);
        } catch (EmptyResultDataAccessException ex) {
            throw new BusinessException(HttpStatus.NOT_FOUND, "PRESCRIPTION_VERSION_NOT_FOUND", "Không tìm thấy phiên bản phiếu");
        }
        List<FoodSafetyAlertView> alerts = new ArrayList<>();
        Set<String> seen = new LinkedHashSet<>();

        // 1. Allergy declarations (matches publish_prescription rules)
        jdbc.query("""
                SELECT DISTINCT fa.food_version_id, hd.status, hd.severity, al.name AS allergen_name
                FROM nutrition.health_declaration hd
                JOIN nutrition.allergen al ON al.id = hd.allergen_id
                JOIN nutrition.food_allergen fa ON fa.allergen_id = hd.allergen_id
                JOIN nutrition.food_version fv ON fv.id = fa.food_version_id AND fv.status = 'PUBLISHED'
                WHERE hd.patient_id = ?
                  AND hd.kind = 'ALLERGY'
                  AND hd.status IN ('PENDING', 'NEEDS_INFORMATION', 'CONFIRMED')
                ORDER BY fa.food_version_id, al.name
                """, (ResultSet rs) -> {
            UUID fvId = rs.getObject("food_version_id", UUID.class);
            String st = rs.getString("status");
            String sev = rs.getString("severity");
            String allergenName = rs.getString("allergen_name");
            String level;
            String reasonCode;
            String summary;
            if ("CONFIRMED".equals(st)) {
                if ("CRITICAL".equals(sev) || "UNKNOWN".equals(sev)) {
                    level = "BLOCKED";
                    reasonCode = "ALLERGY_CRITICAL";
                    summary = "Chặn dị ứng (" + ("CRITICAL".equals(sev) ? "nghiêm trọng" : "chưa rõ mức độ") + "): " + allergenName;
                } else {
                    level = "WARNING";
                    reasonCode = "ALLERGY_NON_CRITICAL";
                    summary = "Dị ứng nhẹ (" + allergenName + ") — cần chọn 'Xác nhận dị ứng nhẹ' và nhập lý do + hướng dẫn";
                }
            } else {
                level = "BLOCKED";
                reasonCode = "ALLERGY_PENDING";
                summary = "Dị ứng đang chờ bác sĩ duyệt (" + allergenName + ") — cần duyệt ở mục Bệnh lý & Dị ứng";
            }
            if (seen.add(fvId + "|" + reasonCode + "|" + summary)) {
                alerts.add(new FoodSafetyAlertView(fvId, level, reasonCode, summary));
            }
        }, patientId);

        // 2. Food restrictions (general or matching confirmed patient condition)
        jdbc.query("""
                SELECT DISTINCT fr.food_version_id, fr.override_allowed, fr.reason, cc.name AS condition_name
                FROM nutrition.food_restriction fr
                JOIN nutrition.food_version fv ON fv.id = fr.food_version_id AND fv.status = 'PUBLISHED'
                LEFT JOIN nutrition.condition_catalog cc ON cc.id = fr.condition_id
                WHERE fr.condition_id IS NULL
                   OR EXISTS (
                       SELECT 1 FROM nutrition.health_declaration hd
                       WHERE hd.patient_id = ?
                         AND hd.condition_id = fr.condition_id
                         AND hd.status = 'CONFIRMED'
                   )
                ORDER BY fr.food_version_id
                """, (ResultSet rs) -> {
            UUID fvId = rs.getObject("food_version_id", UUID.class);
            boolean overrideAllowed = rs.getBoolean("override_allowed");
            String condName = rs.getString("condition_name");
            String reason = rs.getString("reason");
            String level = overrideAllowed ? "WARNING" : "BLOCKED";
            String summary = overrideAllowed
                    ? "Hạn chế" + (condName != null ? " với bệnh lý " + condName : "") + " — cần nhập lý do & hướng dẫn"
                    : "Cấm dùng" + (condName != null ? " cho bệnh lý " + condName : "") + (reason != null && !reason.isBlank() ? ": " + reason : "");
            if (seen.add(fvId + "|FOOD_RESTRICTED|" + summary)) {
                alerts.add(new FoodSafetyAlertView(fvId, level, "FOOD_RESTRICTED", summary));
            }
        }, patientId);

        // 3. Suspended foods
        jdbc.query("""
                SELECT fv.id AS food_version_id
                FROM nutrition.food_version fv
                JOIN nutrition.food f ON f.id = fv.food_id
                WHERE fv.status = 'PUBLISHED' AND f.status = 'SUSPENDED'
                """, (ResultSet rs) -> {
            UUID fvId = rs.getObject("food_version_id", UUID.class);
            if (seen.add(fvId + "|FOOD_SUSPENDED")) {
                alerts.add(new FoodSafetyAlertView(fvId, "BLOCKED", "FOOD_SUSPENDED", "Món đang bị đình chỉ"));
            }
        });

        return alerts;
    }

    @PostMapping("/prescriptions/versions/{versionId}/publish")
    public void publish(@PathVariable UUID versionId) {
        CurrentUser u = require(Role.DOCTOR, Role.HEAD_DOCTOR);
        requirePrescriptionAccess(prescriptionIdForVersion(versionId), u);
        DateTimeFormatter vnDate = DateTimeFormatter.ofPattern("dd/MM/yyyy");
        List<String> allergyConflicts = new ArrayList<>();
        jdbc.query("""
                SELECT DISTINCT pd.plan_date, fv.name AS food_name, al.name AS allergen_name,
                       hd.status AS decl_status, hd.severity
                FROM nutrition.prescription_version pv
                JOIN nutrition.prescription_day pd ON pd.version_id = pv.id
                JOIN nutrition.prescription_item pi ON pi.day_id = pd.id
                JOIN nutrition.food_version fv ON fv.id = pi.food_version_id
                JOIN nutrition.food_allergen fa ON fa.food_version_id = pi.food_version_id
                JOIN nutrition.allergen al ON al.id = fa.allergen_id
                JOIN nutrition.health_declaration hd ON hd.allergen_id = fa.allergen_id
                    AND hd.patient_id = pv.patient_id
                    AND hd.kind = 'ALLERGY'
                WHERE pv.id = ?
                  AND (hd.status IN ('PENDING', 'NEEDS_INFORMATION')
                       OR (hd.status = 'CONFIRMED' AND hd.severity IN ('CRITICAL', 'UNKNOWN'))
                       OR (hd.status = 'CONFIRMED' AND hd.severity = 'NON_CRITICAL'
                           AND (pi.warning_code IS DISTINCT FROM 'ALLERGY_REVIEW' OR pi.override_by IS DISTINCT FROM ?)))
                ORDER BY pd.plan_date, fv.name, al.name
                """, (ResultSet rs) -> {
            if (allergyConflicts.size() >= 3) return;
            LocalDate planDate = rs.getObject("plan_date", LocalDate.class);
            String foodName = rs.getString("food_name");
            String allergenName = rs.getString("allergen_name");
            String st = rs.getString("decl_status");
            String sev = rs.getString("severity");
            String reason = "CONFIRMED".equals(st)
                    ? ("CRITICAL".equals(sev) ? "dị ứng nghiêm trọng" : "UNKNOWN".equals(sev) ? "dị ứng chưa rõ mức độ" : "cần xác nhận dị ứng nhẹ")
                    : "dị ứng đang chờ duyệt";
            allergyConflicts.add("Ngày " + planDate.format(vnDate) + " — " + foodName + " (" + allergenName + " - " + reason + ")");
        }, versionId, u.clinicianId());
        if (!allergyConflicts.isEmpty()) {
            throw bad("ALLERGY_CONFLICT",
                    "Không thể ban hành do xung đột dị ứng: " + String.join("; ", allergyConflicts)
                            + ". Hãy gỡ/đổi món hoặc xử lý tại mục Bệnh lý & Dị ứng.");
        }

        List<String> restrictionConflicts = new ArrayList<>();
        jdbc.query("""
                SELECT DISTINCT pd.plan_date, fv.name AS food_name, f.status AS food_status,
                       cc.name AS condition_name, fr.override_allowed, fr.reason
                FROM nutrition.prescription_version pv
                JOIN nutrition.prescription_day pd ON pd.version_id = pv.id
                JOIN nutrition.prescription_item pi ON pi.day_id = pd.id
                JOIN nutrition.food_version fv ON fv.id = pi.food_version_id
                JOIN nutrition.food f ON f.id = fv.food_id
                LEFT JOIN nutrition.food_restriction fr ON fr.food_version_id = fv.id
                    AND (fr.condition_id IS NULL OR EXISTS (
                        SELECT 1 FROM nutrition.health_declaration hd
                        WHERE hd.patient_id = pv.patient_id AND hd.condition_id = fr.condition_id
                          AND hd.status = 'CONFIRMED'
                    ))
                LEFT JOIN nutrition.condition_catalog cc ON cc.id = fr.condition_id
                WHERE pv.id = ?
                  AND (
                      (f.status = 'RESTRICTED' AND NOT EXISTS (
                          SELECT 1 FROM nutrition.food_restriction r WHERE r.food_version_id = fv.id
                      ))
                      OR (fr.id IS NOT NULL AND (
                          NOT fr.override_allowed
                          OR pi.warning_code IS NULL
                          OR pi.override_by IS DISTINCT FROM ?
                      ))
                  )
                ORDER BY pd.plan_date, fv.name
                """, (ResultSet rs) -> {
            if (restrictionConflicts.size() >= 3) return;
            LocalDate planDate = rs.getObject("plan_date", LocalDate.class);
            String foodName = rs.getString("food_name");
            String condName = rs.getString("condition_name");
            Boolean overrideAllowed = (Boolean) rs.getObject("override_allowed");
            String detail = Boolean.FALSE.equals(overrideAllowed)
                    ? "cấm dùng" + (condName != null ? " với " + condName : "")
                    : "cần lý do & hướng dẫn hạn chế" + (condName != null ? " (" + condName + ")" : "");
            restrictionConflicts.add("Ngày " + planDate.format(vnDate) + " — " + foodName + " (" + detail + ")");
        }, versionId, u.clinicianId());
        if (!restrictionConflicts.isEmpty()) {
            throw bad("FOOD_RESTRICTION_CONFLICT",
                    "Không thể ban hành do món hạn chế/cấm dùng: " + String.join("; ", restrictionConflicts) + ".");
        }

        List<String> overlaps = new ArrayList<>();
        jdbc.query("""
                SELECT DISTINCT new_day.plan_date, old_plan.status AS old_status,
                       (dj.journal_date IS NOT NULL) AS has_journal
                FROM nutrition.prescription_version pv
                JOIN nutrition.prescription_day new_day ON new_day.version_id = pv.id
                JOIN nutrition.applied_prescription_day ap
                  ON ap.patient_id = new_day.patient_id AND ap.plan_date = new_day.plan_date
                JOIN nutrition.prescription_day old_day ON old_day.id = ap.day_id
                JOIN nutrition.prescription_version old_version ON old_version.id = old_day.version_id
                JOIN nutrition.prescription old_plan ON old_plan.id = old_version.prescription_id
                LEFT JOIN nutrition.daily_journal dj
                  ON dj.patient_id = ap.patient_id AND dj.journal_date = ap.plan_date
                WHERE pv.id = ?
                  AND old_version.prescription_id <> pv.prescription_id
                ORDER BY new_day.plan_date
                """, (ResultSet rs) -> {
            if (overlaps.size() >= 3) return;
            LocalDate planDate = rs.getObject("plan_date", LocalDate.class);
            String oldStatus = rs.getString("old_status");
            boolean hasJournal = rs.getBoolean("has_journal");
            if ("STOPPED_EARLY".equals(oldStatus) && hasJournal) {
                overlaps.add("Ngày " + planDate.format(vnDate) + " (đã có nhật ký theo phiếu dừng sớm trước đó)");
            } else {
                String statusLabel = switch (oldStatus == null ? "" : oldStatus) {
                    case "ISSUED" -> "đang hiệu lực";
                    case "STOPPED_EARLY" -> "đã dừng sớm";
                    case "CLOSED" -> "đã đóng";
                    case "EXPIRED" -> "hết hạn";
                    default -> oldStatus;
                };
                overlaps.add("Ngày " + planDate.format(vnDate) + " (thuộc phiếu khác — " + statusLabel + ")");
            }
        }, versionId);
        if (!overlaps.isEmpty()) {
            throw bad("PRESCRIPTION_DATE_OVERLAP",
                    "Không thể ban hành do trùng ngày hiệu lực: " + String.join("; ", overlaps)
                            + ". Hãy dừng sớm phiếu cũ hoặc chọn ngày bắt đầu sau các ngày đã có nhật ký.");
        }

        procedures.publishPrescription(versionId, u.clinicianId());
        UUID patientId = jdbc.queryForObject(
                "SELECT patient_id FROM nutrition.prescription_version WHERE id = ?", UUID.class, versionId);
        if (patientId != null) {
            outbox.enqueue(patientId, Channel.IN_APP, "PRESCRIPTION_PUBLISHED:" + versionId, Source.WORKFLOW, versionId);
        }
    }

    @PostMapping("/prescriptions/{id}/close")
    public void close(@PathVariable UUID id,@Valid @RequestBody CloseRequest r) {
        CurrentUser u = require(Role.DOCTOR, Role.HEAD_DOCTOR);
        requirePrescriptionAccess(id, u);
        if(r.reason().isBlank()) throw bad("REASON_REQUIRED","Đóng phiếu phải có lý do");
        if (!List.of("CLOSED", "CANCELLED", "STOPPED_EARLY").contains(r.status())) throw bad("INVALID_CLOSE_STATUS","Trạng thái đóng phiếu không hợp lệ");
        procedures.closeOrStopPrescription(id,u.clinicianId(),PrescriptionStatus.valueOf(r.status()),r.reason(),r.actualEndDate());
        List<Map<String, Object>> rows = jdbc.queryForList(
                "SELECT patient_id, status FROM nutrition.prescription WHERE id = ?", id);
        if (!rows.isEmpty()) {
            Map<String, Object> row = rows.get(0);
            UUID patientId = (UUID) row.get("patient_id");
            String persistedStatus = row.get("status") != null ? row.get("status").toString() : r.status();
            if (patientId != null) {
                outbox.enqueue(patientId, Channel.IN_APP, "PRESCRIPTION_CLOSED:" + id + ":" + persistedStatus, Source.WORKFLOW, id);
            }
        }
    }

    private void notifyActiveHeadDoctors(UUID sourceId, String eventKey) {
        List<UUID> headDoctors = jdbc.queryForList(
                "SELECT id FROM nutrition.app_user WHERE role = 'HEAD_DOCTOR' AND status = 'ACTIVE'",
                UUID.class
        );
        for (UUID headDoctorId : headDoctors) {
            outbox.enqueue(headDoctorId, Channel.IN_APP, eventKey, Source.WORKFLOW, sourceId);
        }
    }

    @PostMapping("/prescriptions/versions/{versionId}/days/copy")
    @Transactional
    public Map<String,Object> copyDay(@PathVariable UUID versionId,@Valid @RequestBody CopyDayRequest r) {
        CurrentUser u = require(Role.DOCTOR, Role.HEAD_DOCTOR);
        requirePrescriptionAccess(prescriptionIdForVersion(versionId), u);
        Map<String,Object> version=jdbc.queryForMap("SELECT * FROM nutrition.prescription_version WHERE id=?",versionId);
        if (!"DRAFT".equals(version.get("status"))) {
            throw bad("VERSION_IMMUTABLE", "Chỉ được sao chép ngày trên phiên bản nháp");
        }
        if (r.sourceDate().equals(r.targetDate())) {
            throw bad("SAME_DAY", "Ngày đích phải khác ngày nguồn");
        }
        LocalDate effOn = ((java.sql.Date) version.get("effective_on")).toLocalDate();
        LocalDate thru = ((java.sql.Date) version.get("through_date")).toLocalDate();
        if (r.targetDate().isBefore(effOn) || r.targetDate().isAfter(thru)) {
            DateTimeFormatter vnDate = DateTimeFormatter.ofPattern("dd/MM/yyyy");
            throw bad("PLAN_DATE_OUT_OF_RANGE", "Ngày đích phải nằm trong khoảng hiệu lực của phiên bản phiếu (" + effOn.format(vnDate) + " đến " + thru.format(vnDate) + ")");
        }
        Map<String,Object> source;
        try {
            source = jdbc.queryForMap("SELECT * FROM nutrition.prescription_day WHERE version_id=? AND plan_date=?", versionId, r.sourceDate());
        } catch (EmptyResultDataAccessException ex) {
            throw bad("SOURCE_DAY_NOT_FOUND", "Không tìm thấy ngày nguồn trong phiếu thực đơn. Hãy thêm ngày và món ăn trước khi sao chép.");
        }
        List<UUID> existingTargets = jdbc.queryForList(
                "SELECT id FROM nutrition.prescription_day WHERE version_id=? AND plan_date=?",
                UUID.class,
                versionId,
                r.targetDate()
        );
        UUID target;
        if (!existingTargets.isEmpty()) {
            target = existingTargets.get(0);
            jdbc.update("UPDATE nutrition.prescription_day SET copied_from=?, note=? WHERE id=?",
                    source.get("id"), source.get("note"), target);
            jdbc.update("DELETE FROM nutrition.prescription_item WHERE day_id=?", target);
        } else {
            target = UUID.randomUUID();
            jdbc.update("INSERT INTO nutrition.prescription_day(id,version_id,patient_id,plan_date,copied_from,note) VALUES (?,?,?,?,?,?)",
                    target, versionId, source.get("patient_id"), r.targetDate(), source.get("id"), source.get("note"));
        }
        jdbc.update("""
                INSERT INTO nutrition.prescription_item(
                    id, day_id, slot, food_version_id, quantity, unit,
                    warning_code, warning_reason, patient_instruction,
                    override_by, override_at
                )
                SELECT gen_random_uuid(), ?, slot, food_version_id, quantity, unit,
                       warning_code, warning_reason, patient_instruction,
                       override_by, override_at
                FROM nutrition.prescription_item
                WHERE day_id=?
                """, target, source.get("id"));
        return jdbc.queryForMap("SELECT * FROM nutrition.prescription_day WHERE id=?",target);
    }

    @PostMapping("/prescriptions/{versionId}/days/copy")
    @Transactional
    public Map<String,Object> copyDayAlias(@PathVariable UUID versionId,@Valid @RequestBody CopyDayRequest r) {
        return copyDay(versionId, r);
    }

    @PostMapping("/prescriptions/versions/{versionId}/days")
    public Map<String,Object> addDay(@PathVariable UUID versionId,@Valid @RequestBody DayRequest r) {
        CurrentUser u = require(Role.DOCTOR, Role.HEAD_DOCTOR);
        requirePrescriptionAccess(prescriptionIdForVersion(versionId), u);
        Map<String,Object> version=jdbc.queryForMap("SELECT * FROM nutrition.prescription_version WHERE id=?",versionId);
        if (!"DRAFT".equals(version.get("status"))) throw bad("VERSION_IMMUTABLE", "Chỉ được thêm ngày vào phiên bản nháp");
        LocalDate effOn = ((java.sql.Date) version.get("effective_on")).toLocalDate();
        LocalDate thru = ((java.sql.Date) version.get("through_date")).toLocalDate();
        if (r.planDate().isBefore(effOn) || r.planDate().isAfter(thru)) {
            DateTimeFormatter vnDate = DateTimeFormatter.ofPattern("dd/MM/yyyy");
            throw bad("PLAN_DATE_OUT_OF_RANGE", "Ngày thêm vào phải nằm trong khoảng hiệu lực của phiên bản phiếu (" + effOn.format(vnDate) + " đến " + thru.format(vnDate) + ")");
        }
        UUID id=UUID.randomUUID();
        jdbc.update("INSERT INTO nutrition.prescription_day(id,version_id,patient_id,plan_date,note) VALUES (?,?,?,?,?)",id,versionId,version.get("patient_id"),r.planDate(),r.note());
        return jdbc.queryForMap("SELECT * FROM nutrition.prescription_day WHERE id=?",id);
    }

    @DeleteMapping("/prescriptions/versions/{versionId}/days/{dayId}")
    @Transactional
    public void deleteDay(@PathVariable UUID versionId, @PathVariable UUID dayId) {
        CurrentUser u = require(Role.DOCTOR, Role.HEAD_DOCTOR);
        requirePrescriptionAccess(prescriptionIdForVersion(versionId), u);
        String status = jdbc.queryForObject("SELECT status FROM nutrition.prescription_version WHERE id=?", String.class, versionId);
        if (!"DRAFT".equals(status)) throw bad("VERSION_IMMUTABLE", "Chỉ được xóa ngày trên phiên bản nháp");
        jdbc.update("DELETE FROM nutrition.prescription_item WHERE day_id=?", dayId);
        int deleted = jdbc.update("DELETE FROM nutrition.prescription_day WHERE id=? AND version_id=?", dayId, versionId);
        if (deleted == 0) throw new BusinessException(HttpStatus.NOT_FOUND, "PRESCRIPTION_DAY_NOT_FOUND", "Không tìm thấy ngày cần xóa");
    }

    @PostMapping("/prescriptions/days/{dayId}/items")
    public Map<String,Object> addItem(@PathVariable UUID dayId,@Valid @RequestBody ItemRequest r) {
        CurrentUser u = require(Role.DOCTOR, Role.HEAD_DOCTOR);
        requirePrescriptionAccess(prescriptionIdForDay(dayId), u);
        if (!List.of("BREAKFAST", "AM_SNACK", "LUNCH", "PM_SNACK", "DINNER", "EVENING_SNACK").contains(r.slot())) {
            throw bad("INVALID_MEAL_SLOT", "Khung bữa không hợp lệ");
        }
        String versionStatus = jdbc.queryForObject("""
                SELECT pv.status FROM nutrition.prescription_day pd
                JOIN nutrition.prescription_version pv ON pv.id = pd.version_id
                WHERE pd.id = ?""", String.class, dayId);
        if (!"DRAFT".equals(versionStatus)) throw bad("VERSION_IMMUTABLE", "Chỉ được thêm món vào phiên bản nháp");
        Map<String,Object> food;
        try {
            food = jdbc.queryForMap("SELECT f.status, fv.name AS food_name FROM nutrition.food_version fv JOIN nutrition.food f ON f.id=fv.food_id WHERE fv.id=?", r.foodVersionId());
        } catch (EmptyResultDataAccessException ex) {
            throw bad("FOOD_NOT_FOUND", "Không tìm thấy món ăn đã chọn");
        }
        String foodName = String.valueOf(food.get("food_name"));
        if("SUSPENDED".equals(food.get("status"))) throw bad("FOOD_SUSPENDED","Món \"" + foodName + "\" đang bị đình chỉ, không thể thêm vào phiếu.");
        String warningCode = (r.warningCode() == null || r.warningCode().isBlank()) ? null : r.warningCode().trim().toUpperCase();
        if ("CRITICAL".equals(warningCode)) throw bad("CRITICAL_ALLERGY_BLOCKED", "Không thể thêm món \"" + foodName + "\" có cảnh báo dị ứng nghiêm trọng.");
        if (warningCode != null && !List.of("RESTRICTED", "ALLERGY_REVIEW").contains(warningCode)) {
            throw bad("INVALID_WARNING_CODE", "Mã cảnh báo chỉ nhận RESTRICTED hoặc ALLERGY_REVIEW");
        }
        List<String> criticalAllergens = jdbc.queryForList("""
                SELECT DISTINCT al.name FROM nutrition.prescription_day pd
                JOIN nutrition.health_declaration hd ON hd.patient_id=pd.patient_id
                    AND hd.kind='ALLERGY' AND hd.status='CONFIRMED'
                    AND hd.severity IN ('CRITICAL','UNKNOWN')
                JOIN nutrition.food_allergen fa ON fa.allergen_id=hd.allergen_id
                JOIN nutrition.allergen al ON al.id=fa.allergen_id
                WHERE pd.id=? AND fa.food_version_id=?
                ORDER BY al.name""", String.class, dayId, r.foodVersionId());
        if (!criticalAllergens.isEmpty()) {
            throw bad("CRITICAL_ALLERGY_BLOCKED",
                    "Món \"" + foodName + "\" xung đột dị ứng đã xác nhận (" + String.join(", ", criticalAllergens) + ") của bệnh nhân — không được phép thêm.");
        }

        List<String> pendingAllergens = jdbc.queryForList("""
                SELECT DISTINCT al.name FROM nutrition.prescription_day pd
                JOIN nutrition.health_declaration hd ON hd.patient_id=pd.patient_id
                    AND hd.kind='ALLERGY' AND hd.status IN ('PENDING','NEEDS_INFORMATION')
                JOIN nutrition.food_allergen fa ON fa.allergen_id=hd.allergen_id
                JOIN nutrition.allergen al ON al.id=fa.allergen_id
                WHERE pd.id=? AND fa.food_version_id=?
                ORDER BY al.name""", String.class, dayId, r.foodVersionId());
        if (!pendingAllergens.isEmpty()) {
            throw bad("ALLERGY_PENDING_REVIEW",
                    "Món \"" + foodName + "\" trùng khai báo dị ứng đang chờ duyệt (" + String.join(", ", pendingAllergens) + "). Hãy duyệt ở mục Bệnh lý & Dị ứng hoặc chọn món khác.");
        }

        List<String> nonCriticalAllergens = jdbc.queryForList("""
                SELECT DISTINCT al.name FROM nutrition.prescription_day pd
                JOIN nutrition.health_declaration hd ON hd.patient_id=pd.patient_id
                    AND hd.kind='ALLERGY' AND hd.status='CONFIRMED'
                    AND hd.severity = 'NON_CRITICAL'
                JOIN nutrition.food_allergen fa ON fa.allergen_id=hd.allergen_id
                JOIN nutrition.allergen al ON al.id=fa.allergen_id
                WHERE pd.id=? AND fa.food_version_id=?
                ORDER BY al.name""", String.class, dayId, r.foodVersionId());
        if (!nonCriticalAllergens.isEmpty()) {
            if (!"ALLERGY_REVIEW".equals(warningCode)
                    || r.warningReason() == null || r.warningReason().isBlank()
                    || r.patientInstruction() == null || r.patientInstruction().isBlank()) {
                throw bad("ALLERGY_REVIEW_REQUIRED",
                        "Món \"" + foodName + "\" trùng dị ứng nhẹ đã xác nhận (" + String.join(", ", nonCriticalAllergens) + "). Chọn 'Xác nhận dị ứng nhẹ' và nhập đủ lý do + hướng dẫn bệnh nhân.");
            }
        }

        List<Map<String, Object>> matchingRestrictions = jdbc.queryForList("""
                SELECT fr.override_allowed, fr.reason, cc.name AS condition_name
                FROM nutrition.food_restriction fr
                JOIN nutrition.prescription_day pd ON pd.id = ?
                LEFT JOIN nutrition.condition_catalog cc ON cc.id = fr.condition_id
                WHERE fr.food_version_id = ?
                  AND (fr.condition_id IS NULL OR EXISTS (
                      SELECT 1 FROM nutrition.health_declaration hd
                      WHERE hd.patient_id = pd.patient_id AND hd.condition_id = fr.condition_id
                        AND hd.status = 'CONFIRMED'
                  ))""", dayId, r.foodVersionId());
        for (Map<String, Object> restriction : matchingRestrictions) {
            if (Boolean.FALSE.equals(restriction.get("override_allowed"))) {
                String condName = (String) restriction.get("condition_name");
                String reason = (String) restriction.get("reason");
                throw bad("FOOD_RESTRICTION_BLOCKED",
                        "Món \"" + foodName + "\" bị cấm dùng"
                                + (condName != null ? " cho bệnh lý " + condName : "")
                                + (reason != null && !reason.isBlank() ? " (" + reason + ")" : "") + ".");
            }
        }
        boolean requiresRestrictedNote = "RESTRICTED".equals(food.get("status"))
                || "RESTRICTED".equals(warningCode)
                || !matchingRestrictions.isEmpty();
        if (requiresRestrictedNote) {
            if (r.warningReason() == null || r.warningReason().isBlank()
                    || r.patientInstruction() == null || r.patientInstruction().isBlank()) {
                throw bad("RESTRICTED_CONFIRMATION_REQUIRED",
                        "Món \"" + foodName + "\" thuộc nhóm hạn chế hoặc vướng quy tắc bệnh lý — bắt buộc nhập lý do hạn chế và hướng dẫn bệnh nhân.");
            }
            if (warningCode == null) {
                warningCode = "RESTRICTED";
            }
        }
        if ("ALLERGY_REVIEW".equals(warningCode)
                && (r.warningReason() == null || r.warningReason().isBlank()
                || r.patientInstruction() == null || r.patientInstruction().isBlank())) {
            throw bad("ALLERGY_REVIEW_REQUIRED", "Xác nhận dị ứng nhẹ cho món \"" + foodName + "\" bắt buộc nhập lý do và hướng dẫn bệnh nhân.");
        }

        UUID id=UUID.randomUUID();
        boolean hasOverride = warningCode != null;
        jdbc.update(
                "INSERT INTO nutrition.prescription_item(id,day_id,slot,food_version_id,quantity,unit,warning_code,warning_reason,patient_instruction,override_by,override_at) VALUES (?, ?, ?::nutrition.meal_slot, ?, ?, ?, ?, ?, ?, ?, CASE WHEN ? THEN now() ELSE NULL END)",
                id, dayId, r.slot(), r.foodVersionId(), r.quantity(), r.unit().trim(),
                warningCode, r.warningReason() == null ? null : r.warningReason().trim(),
                r.patientInstruction() == null ? null : r.patientInstruction().trim(),
                hasOverride ? u.clinicianId() : null, hasOverride);
        return jdbc.queryForMap("SELECT * FROM nutrition.prescription_item WHERE id=?",id);
    }

    @PutMapping("/prescriptions/days/{dayId}/items/{itemId}")
    @Transactional
    public Map<String, Object> updateItem(@PathVariable UUID dayId, @PathVariable UUID itemId,
                                          @Valid @RequestBody UpdateItemRequest r) {
        CurrentUser u = require(Role.DOCTOR, Role.HEAD_DOCTOR);
        requirePrescriptionAccess(prescriptionIdForDay(dayId), u);
        String versionStatus = jdbc.queryForObject("""
                SELECT pv.status FROM nutrition.prescription_day pd
                JOIN nutrition.prescription_version pv ON pv.id = pd.version_id
                WHERE pd.id = ?""", String.class, dayId);
        if (!"DRAFT".equals(versionStatus)) throw bad("VERSION_IMMUTABLE", "Chỉ được sửa món trên phiên bản nháp");
        if (!List.of("BREAKFAST", "AM_SNACK", "LUNCH", "PM_SNACK", "DINNER", "EVENING_SNACK").contains(r.slot())) {
            throw bad("INVALID_MEAL_SLOT", "Khung bữa không hợp lệ");
        }
        String warningCode = (r.warningCode() == null || r.warningCode().isBlank()) ? null : r.warningCode().trim().toUpperCase();
        if (warningCode != null && !List.of("RESTRICTED", "ALLERGY_REVIEW").contains(warningCode)) {
            throw bad("INVALID_WARNING_CODE", "Mã cảnh báo không hợp lệ");
        }
        if (warningCode != null && (r.warningReason() == null || r.warningReason().isBlank()
                || r.patientInstruction() == null || r.patientInstruction().isBlank())) {
            throw bad("RESTRICTED_CONFIRMATION_REQUIRED", "Món có cảnh báo bắt buộc nhập lý do và hướng dẫn bệnh nhân");
        }
        boolean hasOverride = warningCode != null;
        int updated = jdbc.update("""
                UPDATE nutrition.prescription_item
                SET slot = ?::nutrition.meal_slot, quantity = ?, unit = ?,
                    warning_code = ?, warning_reason = ?, patient_instruction = ?,
                    override_by = ?, override_at = CASE WHEN ? THEN now() ELSE NULL END
                WHERE id = ? AND day_id = ?
                """, r.slot(), r.quantity(), r.unit().trim(),
                warningCode, r.warningReason() == null ? null : r.warningReason().trim(),
                r.patientInstruction() == null ? null : r.patientInstruction().trim(),
                hasOverride ? u.clinicianId() : null, hasOverride, itemId, dayId);
        if (updated == 0) throw new BusinessException(HttpStatus.NOT_FOUND, "PRESCRIPTION_ITEM_NOT_FOUND", "Không tìm thấy món cần sửa");
        return jdbc.queryForMap("SELECT * FROM nutrition.prescription_item WHERE id=?", itemId);
    }

    @DeleteMapping("/prescriptions/days/{dayId}/items/{itemId}")
    @Transactional
    public void deleteItem(@PathVariable UUID dayId, @PathVariable UUID itemId) {
        CurrentUser u = require(Role.DOCTOR, Role.HEAD_DOCTOR);
        requirePrescriptionAccess(prescriptionIdForDay(dayId), u);
        String versionStatus = jdbc.queryForObject("""
                SELECT pv.status FROM nutrition.prescription_day pd
                JOIN nutrition.prescription_version pv ON pv.id = pd.version_id
                WHERE pd.id = ?""", String.class, dayId);
        if (!"DRAFT".equals(versionStatus)) throw bad("VERSION_IMMUTABLE", "Chỉ được xóa món trên phiên bản nháp");
        int deleted = jdbc.update("DELETE FROM nutrition.prescription_item WHERE id=? AND day_id=?", itemId, dayId);
        if (deleted == 0) throw new BusinessException(HttpStatus.NOT_FOUND, "PRESCRIPTION_ITEM_NOT_FOUND", "Không tìm thấy món cần xóa");
    }

    @PostMapping("/prescriptions/versions/{versionId}/apply-template")
    @Transactional
    public ApplyTemplateResponse applyTemplate(@PathVariable UUID versionId, @Valid @RequestBody ApplyTemplateRequest req) {
        CurrentUser u = require(Role.DOCTOR, Role.HEAD_DOCTOR);
        requirePrescriptionAccess(prescriptionIdForVersion(versionId), u);
        Map<String, Object> ver;
        try {
            ver = jdbc.queryForMap("SELECT * FROM nutrition.prescription_version WHERE id=?", versionId);
        } catch (EmptyResultDataAccessException ex) {
            throw new BusinessException(HttpStatus.NOT_FOUND, "PRESCRIPTION_VERSION_NOT_FOUND", "Không tìm thấy phiên bản phiếu");
        }
        if (!"DRAFT".equals(ver.get("status"))) {
            throw bad("VERSION_IMMUTABLE", "Chỉ được áp dụng thực đơn mẫu vào phiếu nháp");
        }
        Map<String, Object> tpl;
        try {
            tpl = jdbc.queryForMap("SELECT * FROM nutrition.meal_template_version WHERE id=?", req.templateVersionId());
        } catch (EmptyResultDataAccessException ex) {
            throw new BusinessException(HttpStatus.NOT_FOUND, "TEMPLATE_NOT_FOUND", "Không tìm thấy thực đơn mẫu");
        }
        if (!"PUBLISHED".equals(tpl.get("status"))) {
            throw bad("TEMPLATE_NOT_PUBLISHED", "Chỉ được áp dụng thực đơn mẫu đã công bố");
        }
        LocalDate effOn = ((java.sql.Date) ver.get("effective_on")).toLocalDate();
        LocalDate thru = ((java.sql.Date) ver.get("through_date")).toLocalDate();
        UUID patientId = (UUID) ver.get("patient_id");

        List<Map<String, Object>> tplItems = jdbc.queryForList("""
                SELECT mti.day_offset, mti.slot::text AS slot, mti.food_version_id, mti.quantity, mti.unit,
                       fv.name AS food_name, f.status AS food_status
                FROM nutrition.meal_template_item mti
                JOIN nutrition.food_version fv ON fv.id = mti.food_version_id
                JOIN nutrition.food f ON f.id = fv.food_id
                WHERE mti.template_version_id = ?
                ORDER BY mti.day_offset ASC, mti.slot ASC
                """, req.templateVersionId());

        int daysAdded = 0;
        int itemsAdded = 0;
        List<String> skipped = new ArrayList<>();
        Map<LocalDate, UUID> dayCache = new LinkedHashMap<>();
        jdbc.query("SELECT id, plan_date FROM nutrition.prescription_day WHERE version_id=?", rs -> {
            dayCache.put(rs.getDate("plan_date").toLocalDate(), rs.getObject("id", UUID.class));
        }, versionId);

        for (Map<String, Object> it : tplItems) {
            int offset = ((Number) it.get("day_offset")).intValue();
            LocalDate targetDate = effOn.plusDays(offset);
            if (targetDate.isAfter(thru)) {
                continue;
            }
            String foodName = (String) it.get("food_name");
            String foodStatus = (String) it.get("food_status");
            UUID foodVerId = (UUID) it.get("food_version_id");
            if ("SUSPENDED".equals(foodStatus)) {
                skipped.add(targetDate + " · " + foodName + " (món đang bị đình chỉ)");
                continue;
            }
            Integer blockingAllergy = jdbc.queryForObject("""
                    SELECT count(*) FROM nutrition.health_declaration hd
                    JOIN nutrition.food_allergen fa ON fa.allergen_id = hd.allergen_id
                    WHERE hd.patient_id = ? AND fa.food_version_id = ?
                      AND hd.kind = 'ALLERGY' AND hd.status = 'CONFIRMED'
                      AND hd.severity IN ('CRITICAL', 'UNKNOWN')
                    """, Integer.class, patientId, foodVerId);
            if (blockingAllergy != null && blockingAllergy > 0) {
                skipped.add(targetDate + " · " + foodName + " (xung đột dị ứng nghiêm trọng/chưa rõ)");
                continue;
            }
            UUID dayId = dayCache.get(targetDate);
            if (dayId == null) {
                dayId = UUID.randomUUID();
                jdbc.update("INSERT INTO nutrition.prescription_day(id,version_id,patient_id,plan_date,note) VALUES (?,?,?,?,?)",
                        dayId, versionId, patientId, targetDate, "Áp dụng từ mẫu: " + tpl.get("name"));
                dayCache.put(targetDate, dayId);
                daysAdded++;
            }
            jdbc.update("""
                    INSERT INTO nutrition.prescription_item(id,day_id,slot,food_version_id,quantity,unit)
                    VALUES (?, ?, ?::nutrition.meal_slot, ?, ?, ?)
                    """, UUID.randomUUID(), dayId, it.get("slot"), foodVerId, it.get("quantity"), it.get("unit"));
            itemsAdded++;
        }
        return new ApplyTemplateResponse(daysAdded, itemsAdded, skipped);
    }

    @GetMapping("/prescriptions/my-calendar")
    public List<CalendarResponse> calendar() {
        CurrentUser u = require(Role.PATIENT);
        List<PrescriptionItemView> allItems = jdbc.query("""
                SELECT pi.id, pi.day_id, pi.slot::text AS slot, pi.food_version_id, fv.name AS food_name,
                       pi.quantity, pi.unit, pi.warning_code, pi.warning_reason, pi.patient_instruction
                FROM nutrition.applied_prescription_day ad
                JOIN nutrition.prescription_item pi ON pi.day_id = ad.day_id
                JOIN nutrition.food_version fv ON fv.id = pi.food_version_id
                WHERE ad.patient_id = ?
                ORDER BY ad.plan_date ASC, pi.slot ASC
                """, (ResultSet rs, int rowNum) -> new PrescriptionItemView(
                rs.getObject("id", UUID.class),
                rs.getObject("day_id", UUID.class),
                rs.getString("slot"),
                rs.getObject("food_version_id", UUID.class),
                rs.getString("food_name"),
                rs.getBigDecimal("quantity"),
                rs.getString("unit"),
                rs.getString("warning_code"),
                rs.getString("warning_reason"),
                rs.getString("patient_instruction"),
                null, null, null, null, null, null, null), u.patientId());
        Map<UUID, List<PrescriptionItemView>> itemsByDay = new LinkedHashMap<>();
        for (PrescriptionItemView item : allItems) {
            itemsByDay.computeIfAbsent(item.dayId(), k -> new ArrayList<>()).add(item);
        }
        return jdbc.query("SELECT plan_date, day_id, version_id, prescription_id, target_kcal, protein_percent, carb_percent, fat_percent, water_ml, display_state FROM nutrition.patient_prescription_calendar WHERE patient_id=? ORDER BY plan_date",
                (ResultSet rs, int rowNum) -> {
                    UUID dayId = rs.getObject("day_id", UUID.class);
                    return new CalendarResponse(
                            rs.getObject("plan_date", LocalDate.class),
                            dayId,
                            rs.getObject("version_id", UUID.class),
                            rs.getObject("prescription_id", UUID.class),
                            rs.getBigDecimal("target_kcal"),
                            rs.getBigDecimal("protein_percent"),
                            rs.getBigDecimal("carb_percent"),
                            rs.getBigDecimal("fat_percent"),
                            rs.getInt("water_ml"),
                            rs.getString("display_state"),
                            itemsByDay.getOrDefault(dayId, List.of()));
                }, u.patientId());
    }

    private UUID prescriptionIdForVersion(UUID versionId) {
        try {
            return jdbc.queryForObject("SELECT prescription_id FROM nutrition.prescription_version WHERE id=?", UUID.class, versionId);
        } catch (RuntimeException ex) {
            throw new BusinessException(HttpStatus.NOT_FOUND, "PRESCRIPTION_VERSION_NOT_FOUND", "Không tìm thấy phiên bản phiếu chỉ định");
        }
    }
    private UUID prescriptionIdForDay(UUID dayId) {
        try {
            return jdbc.queryForObject("SELECT pv.prescription_id FROM nutrition.prescription_day pd JOIN nutrition.prescription_version pv ON pv.id=pd.version_id WHERE pd.id=?", UUID.class, dayId);
        } catch (RuntimeException ex) {
            throw new BusinessException(HttpStatus.NOT_FOUND, "PRESCRIPTION_DAY_NOT_FOUND", "Không tìm thấy ngày trong phiếu chỉ định");
        }
    }
    private void requirePrescriptionAccess(UUID prescriptionId, CurrentUser user) {
        if (user.role() == Role.HEAD_DOCTOR) return;
        Integer allowed = jdbc.queryForObject("""
                SELECT count(*) FROM nutrition.prescription p
                JOIN nutrition.assignment a ON a.id=p.assignment_id
                WHERE p.id=? AND a.doctor_id=? AND a.status='TRACKING'
                """, Integer.class, prescriptionId, user.clinicianId());
        if (allowed == null || allowed == 0) throw forbidden();
    }
    private static BigDecimal scaleNutrition(BigDecimal val, BigDecimal factor) {
        if (val == null || factor == null) return null;
        return val.multiply(factor).setScale(1, RoundingMode.HALF_UP);
    }

    private CurrentUser require(Role... roles){CurrentUser u=SecurityContextHelper.requireCurrentUser();for(Role r:roles)if(u.role()==r)return u;throw forbidden();}
    private static BusinessException bad(String c,String m){return new BusinessException(HttpStatus.BAD_REQUEST,c,m);} private static BusinessException forbidden(){return new BusinessException(HttpStatus.FORBIDDEN,"FORBIDDEN","Bạn không có quyền thực hiện thao tác này");}
    public record TemplateRequest(@NotBlank String name){} public record ReviewRequest(@NotBlank String result,String note){}
    public record TemplateItemDetail(UUID id, UUID templateVersionId, int dayOffset, String slot,
                                     UUID foodVersionId, String foodName, BigDecimal quantity, String unit) {}
    public record TemplateResponse(UUID id, UUID templateId, int versionNo, String name, String status,
                                   String reviewNote, List<TemplateItemDetail> items) {}
    public record PrescriptionSummaryResponse(UUID prescriptionId, UUID versionId, int versionNo,
                                              UUID patientId, String patientName, Long patientCode,
                                              UUID assignmentId, LocalDate periodStart, LocalDate periodEnd,
                                              String prescriptionStatus, String versionStatus,
                                              BigDecimal targetKcal, BigDecimal proteinPercent,
                                              BigDecimal carbPercent, BigDecimal fatPercent, int waterMl) {}
    public record PrescriptionDayView(UUID id, LocalDate planDate, String note) {}
    public record PrescriptionItemView(UUID id, UUID dayId, String slot, UUID foodVersionId, String foodName,
                                       BigDecimal quantity, String unit, String warningCode,
                                       String warningReason, String patientInstruction,
                                       BigDecimal kcal, BigDecimal proteinG, BigDecimal carbG,
                                       BigDecimal fatG, BigDecimal sugarG, BigDecimal sodiumMg,
                                       BigDecimal glycemicIndex) {}
    public record PrescriptionVersionDetailResponse(UUID versionId, UUID patientId,
                                                    LocalDate effectiveOn, LocalDate throughDate, String status,
                                                    BigDecimal targetKcal, BigDecimal proteinPercent,
                                                    BigDecimal carbPercent, BigDecimal fatPercent, int waterMl,
                                                    List<PrescriptionDayView> days,
                                                    List<PrescriptionItemView> items) {}
    public record UpdateItemRequest(@NotBlank String slot, @NotNull @DecimalMin("0.001") BigDecimal quantity,
                                    @NotBlank String unit, String warningCode,
                                    String warningReason, String patientInstruction) {}
    public record ApplyTemplateRequest(@NotNull UUID templateVersionId) {}
    public record ApplyTemplateResponse(int daysAdded, int itemsAdded, List<String> skippedItems) {}
    public record TemplateItemRequest(@NotNull Integer dayOffset, @NotBlank String slot, @NotNull UUID foodVersionId,
                                      @NotNull @DecimalMin("0.001") BigDecimal quantity, @NotBlank String unit) {}
    public record TemplateItemResponse(UUID id, UUID templateVersionId, int dayOffset, String slot,
                                       UUID foodVersionId, BigDecimal quantity, String unit) {}
    public record PrescriptionResponse(UUID id, UUID prescriptionId, UUID patientId, int versionNo,
                                       LocalDate effectiveOn, LocalDate throughDate, BigDecimal targetKcal,
                                       BigDecimal proteinPercent, BigDecimal carbPercent, BigDecimal fatPercent,
                                       int waterMl, String status) {}
    public record PrescriptionRequest(@NotNull UUID assignmentId,@NotNull LocalDate start,@NotNull LocalDate end,@NotNull @DecimalMin("0.01") BigDecimal targetKcal,@NotNull BigDecimal proteinPercent,@NotNull BigDecimal carbPercent,@NotNull BigDecimal fatPercent,@NotNull @DecimalMin("1") Integer waterMl,String avoidFoodNotes,String patientInstruction){}
    public record VersionRequest(@NotNull LocalDate effectiveOn,@NotNull LocalDate throughDate,@NotNull @DecimalMin("0.01") BigDecimal targetKcal,@NotNull BigDecimal proteinPercent,@NotNull BigDecimal carbPercent,@NotNull BigDecimal fatPercent,@NotNull @DecimalMin("1") Integer waterMl,@NotBlank String changeReason){}
    public record CloseRequest(@NotBlank String status,@NotBlank String reason,LocalDate actualEndDate){} public record CopyDayRequest(@NotNull LocalDate sourceDate,@NotNull LocalDate targetDate){}
    public record DayRequest(@NotNull LocalDate planDate,String note){}
    public record ItemRequest(@NotBlank String slot,@NotNull UUID foodVersionId,@NotNull @DecimalMin("0.001") BigDecimal quantity,@NotBlank String unit,String warningCode,String warningReason,String patientInstruction){}
    public record FoodSafetyAlertView(UUID foodVersionId, String level, String reasonCode, String summary) {}
    public record CalendarResponse(LocalDate planDate, UUID dayId, UUID versionId, UUID prescriptionId,
                                   BigDecimal targetKcal, BigDecimal proteinPercent, BigDecimal carbPercent,
                                   BigDecimal fatPercent, int waterMl, String displayState,
                                   List<PrescriptionItemView> items) {}
}
