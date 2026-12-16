package com.nhom12.nutrition.mealplan;

import com.nhom12.nutrition.auth.CurrentUser;
import com.nhom12.nutrition.auth.Role;
import com.nhom12.nutrition.auth.SecurityContextHelper;
import com.nhom12.nutrition.shared.error.BusinessException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.sql.ResultSet;
import org.springframework.dao.EmptyResultDataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
public class MealplanModuleController {
    private final JdbcTemplate jdbc;
    private final PrescriptionProcedureService procedures;
    public MealplanModuleController(JdbcTemplate jdbc, PrescriptionProcedureService procedures) { this.jdbc=jdbc; this.procedures=procedures; }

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

    @PostMapping("/meal-plan-templates")
    @Transactional
    public Map<String,Object> createTemplate(@Valid @RequestBody TemplateRequest r) {
        CurrentUser u=require(Role.DOCTOR,Role.HEAD_DOCTOR);
        UUID template=UUID.randomUUID(), version=UUID.randomUUID();
        jdbc.update("INSERT INTO nutrition.meal_template(id) VALUES (?)",template);
        jdbc.update("INSERT INTO nutrition.meal_template_version(id,template_id,version_no,name,status,proposed_by) VALUES (?,?,1,?,'IN_REVIEW',?)",version,template,r.name(),u.clinicianId());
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
        if("PUBLISHED".equals(r.result())) jdbc.update("UPDATE nutrition.meal_template_version SET status='SUPERSEDED' WHERE template_id=? AND status='PUBLISHED'",v.get("template_id"));
        jdbc.update("UPDATE nutrition.meal_template_version SET status=?,reviewed_by=?,reviewed_at=now(),review_note=? WHERE id=?",r.result(),u.clinicianId(),r.note()==null?null:r.note().trim(),versionId);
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
                       pi.quantity, pi.unit, pi.warning_code
                FROM nutrition.prescription_item pi
                JOIN nutrition.prescription_day pd ON pd.id = pi.day_id
                JOIN nutrition.food_version fv ON fv.id = pi.food_version_id
                WHERE pd.version_id = ?
                ORDER BY pd.plan_date ASC, pi.slot ASC
                """, (rs, rowNum) -> new PrescriptionItemView(
                rs.getObject("id", UUID.class),
                rs.getObject("day_id", UUID.class),
                rs.getString("slot"),
                rs.getObject("food_version_id", UUID.class),
                rs.getString("food_name"),
                rs.getBigDecimal("quantity"),
                rs.getString("unit"),
                rs.getString("warning_code")), versionId);
        return new PrescriptionVersionDetailResponse(versionId, days, items);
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
        CurrentUser u=require(Role.DOCTOR,Role.HEAD_DOCTOR); PrescriptionRules.validatePeriod(r.effectiveOn(), r.throughDate()); PrescriptionRules.validateMacros(r.proteinPercent(), r.carbPercent(), r.fatPercent());
        if(r.targetKcal().signum()<=0) throw bad("TARGET_KCAL_REQUIRED","Mục tiêu kcal phải lớn hơn 0");
        Map<String,Object> p=jdbc.queryForMap("SELECT * FROM nutrition.prescription WHERE id=?",id);
        if(u.role()==Role.DOCTOR && !u.clinicianId().equals(jdbc.queryForObject("SELECT doctor_id FROM nutrition.assignment WHERE id=?",UUID.class,p.get("assignment_id")))) throw forbidden();
        LocalDate today = LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"));
        LocalDate periodStart = jdbc.queryForObject("SELECT period_start FROM nutrition.prescription WHERE id=?", LocalDate.class, id);
        LocalDate periodEnd = jdbc.queryForObject("SELECT period_end FROM nutrition.prescription WHERE id=?", LocalDate.class, id);
        PrescriptionRules.validateAdjustmentWindow(r.effectiveOn(), today, periodStart, periodEnd);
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

    @PostMapping("/prescriptions/versions/{versionId}/publish")
    public void publish(@PathVariable UUID versionId) {
        CurrentUser u = require(Role.DOCTOR, Role.HEAD_DOCTOR);
        requirePrescriptionAccess(prescriptionIdForVersion(versionId), u);
        procedures.publishPrescription(versionId, u.clinicianId());
    }

    @PostMapping("/prescriptions/{id}/close")
    public void close(@PathVariable UUID id,@Valid @RequestBody CloseRequest r) {
        CurrentUser u = require(Role.DOCTOR, Role.HEAD_DOCTOR);
        requirePrescriptionAccess(id, u);
        if(r.reason().isBlank()) throw bad("REASON_REQUIRED","Đóng phiếu phải có lý do");
        if (!List.of("CLOSED", "CANCELLED", "STOPPED_EARLY").contains(r.status())) throw bad("INVALID_CLOSE_STATUS","Trạng thái đóng phiếu không hợp lệ");
        procedures.closeOrStopPrescription(id,u.clinicianId(),PrescriptionStatus.valueOf(r.status()),r.reason(),r.actualEndDate());
    }

    @PostMapping("/prescriptions/versions/{versionId}/days/copy")
    @Transactional
    public Map<String,Object> copyDay(@PathVariable UUID versionId,@Valid @RequestBody CopyDayRequest r) {
        CurrentUser u = require(Role.DOCTOR, Role.HEAD_DOCTOR);
        requirePrescriptionAccess(prescriptionIdForVersion(versionId), u);
        Map<String,Object> source;
        try {
            source = jdbc.queryForMap("SELECT * FROM nutrition.prescription_day WHERE version_id=? AND plan_date=?", versionId, r.sourceDate());
        } catch (EmptyResultDataAccessException ex) {
            throw bad("SOURCE_DAY_NOT_FOUND", "Không tìm thấy ngày nguồn trong phiếu thực đơn. Hãy thêm ngày và món ăn trước khi sao chép.");
        }
        UUID target=UUID.randomUUID(); jdbc.update("INSERT INTO nutrition.prescription_day(id,version_id,patient_id,plan_date,copied_from,note) VALUES (?,?,?,?,?,?)",target,versionId,source.get("patient_id"),r.targetDate(),source.get("id"),source.get("note"));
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
        UUID id=UUID.randomUUID();
        jdbc.update("INSERT INTO nutrition.prescription_day(id,version_id,patient_id,plan_date,note) VALUES (?,?,?,?,?)",id,versionId,version.get("patient_id"),r.planDate(),r.note());
        return jdbc.queryForMap("SELECT * FROM nutrition.prescription_day WHERE id=?",id);
    }

    @PostMapping("/prescriptions/days/{dayId}/items")
    public Map<String,Object> addItem(@PathVariable UUID dayId,@Valid @RequestBody ItemRequest r) {
        CurrentUser u = require(Role.DOCTOR, Role.HEAD_DOCTOR);
        requirePrescriptionAccess(prescriptionIdForDay(dayId), u);
        if (!List.of("BREAKFAST", "AM_SNACK", "LUNCH", "PM_SNACK", "DINNER", "EVENING_SNACK").contains(r.slot())) {
            throw bad("INVALID_MEAL_SLOT", "Khung bữa không hợp lệ");
        }
        Map<String,Object> food;
        try {
            food = jdbc.queryForMap("SELECT f.status FROM nutrition.food_version fv JOIN nutrition.food f ON f.id=fv.food_id WHERE fv.id=?", r.foodVersionId());
        } catch (EmptyResultDataAccessException ex) {
            throw bad("FOOD_NOT_FOUND", "Không tìm thấy món ăn đã chọn");
        }
        if("SUSPENDED".equals(food.get("status"))) throw bad("FOOD_SUSPENDED","Không thể dùng món đang bị đình chỉ");
        if ("CRITICAL".equals(r.warningCode())) throw bad("CRITICAL_ALLERGY_BLOCKED", "Không thể thêm món có cảnh báo dị ứng nghiêm trọng");
        Integer conflict = jdbc.queryForObject("""
                SELECT count(*) FROM nutrition.prescription_day pd
                JOIN nutrition.health_declaration hd ON hd.patient_id=pd.patient_id
                    AND hd.kind='ALLERGY' AND hd.status='CONFIRMED'
                    AND hd.severity IN ('CRITICAL','UNKNOWN')
                JOIN nutrition.food_allergen fa ON fa.allergen_id=hd.allergen_id
                JOIN nutrition.food_version fv ON fv.id=fa.food_version_id
                WHERE pd.id=? AND fv.id=?""", Integer.class, dayId, r.foodVersionId());
        if (conflict != null && conflict > 0) throw bad("CRITICAL_ALLERGY_BLOCKED", "Món trùng dị ứng đã xác nhận của bệnh nhân");
        if("RESTRICTED".equals(r.warningCode()) && (r.warningReason()==null || r.warningReason().isBlank() || r.patientInstruction()==null || r.patientInstruction().isBlank())) throw bad("RESTRICTED_CONFIRMATION_REQUIRED","Món hạn chế cần lý do và hướng dẫn bệnh nhân");
        UUID id=UUID.randomUUID();
        String warningCode = (r.warningCode() == null || r.warningCode().isBlank()) ? null : r.warningCode().trim();
        boolean hasOverride = warningCode != null;
        jdbc.update(
                "INSERT INTO nutrition.prescription_item(id,day_id,slot,food_version_id,quantity,unit,warning_code,warning_reason,patient_instruction,override_by,override_at) VALUES (?, ?, ?::nutrition.meal_slot, ?, ?, ?, ?, ?, ?, ?, CASE WHEN ? THEN now() ELSE NULL END)",
                id, dayId, r.slot(), r.foodVersionId(), r.quantity(), r.unit().trim(),
                warningCode, r.warningReason(), r.patientInstruction(),
                hasOverride ? u.clinicianId() : null, hasOverride);
        return jdbc.queryForMap("SELECT * FROM nutrition.prescription_item WHERE id=?",id);
    }

    @GetMapping("/prescriptions/my-calendar")
    public List<CalendarResponse> calendar() {
        CurrentUser u = require(Role.PATIENT);
        List<PrescriptionItemView> allItems = jdbc.query("""
                SELECT pi.id, pi.day_id, pi.slot::text AS slot, pi.food_version_id, fv.name AS food_name,
                       pi.quantity, pi.unit, pi.warning_code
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
                rs.getString("warning_code")), u.patientId());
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
                                       BigDecimal quantity, String unit, String warningCode) {}
    public record PrescriptionVersionDetailResponse(UUID versionId, List<PrescriptionDayView> days,
                                                    List<PrescriptionItemView> items) {}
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
    public record CalendarResponse(LocalDate planDate, UUID dayId, UUID versionId, UUID prescriptionId,
                                   BigDecimal targetKcal, BigDecimal proteinPercent, BigDecimal carbPercent,
                                   BigDecimal fatPercent, int waterMl, String displayState,
                                   List<PrescriptionItemView> items) {}
}
