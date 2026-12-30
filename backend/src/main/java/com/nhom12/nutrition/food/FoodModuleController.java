package com.nhom12.nutrition.food;

import com.nhom12.nutrition.auth.CurrentUser;
import com.nhom12.nutrition.auth.Role;
import com.nhom12.nutrition.auth.SecurityContextHelper;
import com.nhom12.nutrition.communication.NotificationOutboxService;
import com.nhom12.nutrition.communication.NotificationOutboxService.Channel;
import com.nhom12.nutrition.communication.NotificationOutboxService.Source;
import com.nhom12.nutrition.shared.VietnameseSearchUtil;
import com.nhom12.nutrition.shared.error.BusinessException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.sql.ResultSet;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
public class FoodModuleController {
    private final JdbcTemplate jdbc;
    private final NotificationOutboxService outbox;

    public FoodModuleController(JdbcTemplate jdbc, NotificationOutboxService outbox) {
        this.jdbc = jdbc;
        this.outbox = outbox;
    }

    @GetMapping("/foods")
    public List<FoodResponse> foods(@RequestParam(required = false) String q,
                                           @RequestParam(required = false) UUID groupId,
                                           @RequestParam(required = false) String status) {
        String effective = status == null ? "PUBLISHED" : status;
        String normalizedQ = (q == null || q.isBlank()) ? null : VietnameseSearchUtil.normalize(q);
        Map<UUID, List<UnitConversionView>> convDetailsByVersion = new LinkedHashMap<>();
        jdbc.query("""
                SELECT food_version_id, unit_name, to_base_unit
                FROM nutrition.food_unit_conversion
                ORDER BY unit_name
                """, (ResultSet rs) -> {
            UUID versionId = rs.getObject("food_version_id", UUID.class);
            convDetailsByVersion.computeIfAbsent(versionId, k -> new ArrayList<>())
                    .add(new UnitConversionView(rs.getString("unit_name"), rs.getBigDecimal("to_base_unit")));
        });
        String sql = """
                SELECT fv.id, fv.food_id, fv.version_no, fv.food_group_id, fv.name, fv.preparation,
                       fv.base_unit, fv.base_quantity, fv.kcal, fv.protein_g, fv.carb_g, fv.fat_g,
                       fv.fiber_g, fv.sugar_g, fv.sodium_mg, fv.cholesterol_mg, fv.status,
                       f.status AS food_status, fv.image_url
                FROM nutrition.food_version fv JOIN nutrition.food f ON f.id = fv.food_id
                WHERE fv.status = ? AND (?::uuid IS NULL OR fv.food_group_id = ?)
                  AND (?::text IS NULL OR %s LIKE '%%' || ? || '%%')
                ORDER BY fv.name, fv.version_no DESC""".formatted(VietnameseSearchUtil.sqlNormalized("fv.name"));
        return jdbc.query(sql, (ResultSet rs, int rowNum) -> {
            UUID versionId = rs.getObject("id", UUID.class);
            List<UnitConversionView> details = convDetailsByVersion.getOrDefault(versionId, List.of());
            List<String> unitNames = details.stream().map(UnitConversionView::unitName).toList();
            return new FoodResponse(
                    versionId, rs.getObject("food_id", UUID.class), rs.getInt("version_no"),
                    rs.getObject("food_group_id", UUID.class), rs.getString("name"), rs.getString("preparation"),
                    rs.getString("base_unit"), rs.getBigDecimal("base_quantity"), rs.getBigDecimal("kcal"),
                    rs.getBigDecimal("protein_g"), rs.getBigDecimal("carb_g"), rs.getBigDecimal("fat_g"),
                    rs.getBigDecimal("fiber_g"), rs.getBigDecimal("sugar_g"), rs.getBigDecimal("sodium_mg"),
                    rs.getBigDecimal("cholesterol_mg"), rs.getString("status"), rs.getString("food_status"),
                    unitNames, rs.getString("image_url"), details);
        }, effective, groupId, groupId, normalizedQ, normalizedQ);
    }

    @GetMapping("/admin/food-groups")
    public List<Map<String, Object>> groups() {
        return jdbc.queryForList("SELECT id, name, active FROM nutrition.food_group ORDER BY name");
    }

    @GetMapping("/food-groups")
    public List<FoodGroupResponse> readableGroups() {
        require(Role.PATIENT, Role.DOCTOR, Role.HEAD_DOCTOR, Role.ADMIN);
        return jdbc.query("SELECT id, name, active FROM nutrition.food_group WHERE active=true ORDER BY name",
                (ResultSet rs, int rowNum) -> new FoodGroupResponse(rs.getObject("id", UUID.class), rs.getString("name"), rs.getBoolean("active")));
    }

    @PostMapping("/admin/food-groups")
    public Map<String, Object> createGroup(@Valid @RequestBody GroupRequest request) {
        UUID id = UUID.randomUUID();
        jdbc.update("INSERT INTO nutrition.food_group(id,name,active) VALUES (?, ?, true)", id, request.name());
        return jdbc.queryForMap("SELECT id,name,active FROM nutrition.food_group WHERE id = ?", id);
    }

    @PatchMapping("/admin/food-groups/{id}")
    public Map<String, Object> updateGroup(@PathVariable UUID id, @Valid @RequestBody GroupRequest request) {
        int updated = jdbc.update("UPDATE nutrition.food_group SET name = ? WHERE id = ?", request.name(), id);
        if (updated == 0) throw notFound("FOOD_GROUP_NOT_FOUND", "Không tìm thấy nhóm thực phẩm");
        return jdbc.queryForMap("SELECT id,name,active FROM nutrition.food_group WHERE id = ?", id);
    }

    @DeleteMapping("/admin/food-groups/{id}")
    public void disableGroup(@PathVariable UUID id) {
        if (jdbc.update("UPDATE nutrition.food_group SET active = false WHERE id = ?", id) == 0) {
            throw notFound("FOOD_GROUP_NOT_FOUND", "Không tìm thấy nhóm thực phẩm");
        }
    }

    @PostMapping("/foods")
    @Transactional
    public Map<String, Object> createFood(@Valid @RequestBody FoodRequest request) {
        CurrentUser user = require(Role.DOCTOR, Role.HEAD_DOCTOR);
        UUID foodId = UUID.randomUUID();
        UUID versionId = UUID.randomUUID();
        jdbc.update("INSERT INTO nutrition.food(id,status) VALUES (?, 'DRAFT')", foodId);
        insertVersion(versionId, foodId, 1, request, user, "IN_REVIEW");
        if (user.role() == Role.DOCTOR) {
            notifyActiveHeadDoctors(versionId, "FOOD_PROPOSED:" + versionId);
        }
        return foodVersion(versionId);
    }

    @PostMapping("/foods/{foodId}/versions")
    @Transactional
    public Map<String, Object> createVersion(@PathVariable UUID foodId, @Valid @RequestBody FoodRequest request) {
        CurrentUser user = require(Role.DOCTOR, Role.HEAD_DOCTOR);
        Integer next = jdbc.queryForObject("SELECT COALESCE(MAX(version_no),0)+1 FROM nutrition.food_version WHERE food_id = ?", Integer.class, foodId);
        if (next == null) next = 1;
        UUID versionId = UUID.randomUUID();
        insertVersion(versionId, foodId, next, request, user, "IN_REVIEW");
        if (user.role() == Role.DOCTOR) {
            notifyActiveHeadDoctors(versionId, "FOOD_PROPOSED:" + versionId);
        }
        return foodVersion(versionId);
    }

    @PostMapping("/head-doctor/food-versions/{versionId}/review")
    @Transactional
    public Map<String, Object> review(@PathVariable UUID versionId, @Valid @RequestBody ReviewRequest request) {
        CurrentUser user = require(Role.HEAD_DOCTOR);
        if (!request.result().equals("PUBLISHED") && !request.result().equals("REJECTED")) {
            throw bad("INVALID_REVIEW", "Kết quả duyệt phải là PUBLISHED hoặc REJECTED");
        }
        Map<String, Object> version = foodVersion(versionId);
        if (!"IN_REVIEW".equals(version.get("status"))) {
            throw new BusinessException(HttpStatus.CONFLICT, "FOOD_VERSION_NOT_IN_REVIEW",
                    "Chỉ có thể duyệt phiên bản món ăn đang ở trạng thái Chờ duyệt");
        }
        if ("PUBLISHED".equals(request.result())) {
            jdbc.update("UPDATE nutrition.food_version SET status='SUPERSEDED' WHERE food_id=? AND status='PUBLISHED'", version.get("food_id"));
            jdbc.update("UPDATE nutrition.food SET status='AVAILABLE' WHERE id=? AND status='DRAFT'", version.get("food_id"));
        }
        jdbc.update("UPDATE nutrition.food_version SET status=?, reviewed_by=?, reviewed_at=now(), review_note=? WHERE id=?",
                request.result(), user.clinicianId(), request.note(), versionId);
        UUID proposedBy = (UUID) version.get("proposed_by");
        if (proposedBy != null && !proposedBy.equals(user.clinicianId())) {
            String key = ("PUBLISHED".equals(request.result()) ? "FOOD_APPROVED:" : "FOOD_REJECTED:") + versionId;
            outbox.enqueue(proposedBy, Channel.IN_APP, key, Source.WORKFLOW, versionId);
        }
        return foodVersion(versionId);
    }

    @PatchMapping("/head-doctor/foods/{foodId}/status")
    public Map<String, Object> changeStatus(@PathVariable UUID foodId, @Valid @RequestBody StatusRequest request) {
        CurrentUser user = require(Role.HEAD_DOCTOR);
        if (!List.of("AVAILABLE", "RESTRICTED", "SUSPENDED").contains(request.status())) {
            throw bad("INVALID_FOOD_STATUS", "Trạng thái món không hợp lệ");
        }
        if ("RESTRICTED".equals(request.status()) && (request.reason() == null || request.reason().isBlank())) {
            throw bad("REASON_REQUIRED", "Món hạn chế phải có lý do");
        }
        if (jdbc.update("UPDATE nutrition.food SET status=? WHERE id=?", request.status(), foodId) == 0) {
            throw notFound("FOOD_NOT_FOUND", "Không tìm thấy món ăn");
        }
        if ("SUSPENDED".equals(request.status()) || "RESTRICTED".equals(request.status())) {
            List<UUID> affectedDoctors = jdbc.queryForList("""
                    SELECT DISTINCT a.doctor_id
                    FROM nutrition.prescription p
                    JOIN nutrition.assignment a ON a.id = p.assignment_id AND a.ended_at IS NULL
                    JOIN nutrition.prescription_version pv ON pv.prescription_id = p.id
                    JOIN nutrition.prescription_day pd ON pd.version_id = pv.id
                    JOIN nutrition.prescription_item pi ON pi.day_id = pd.id
                    JOIN nutrition.food_version fv ON fv.id = pi.food_version_id
                    WHERE fv.food_id = ?
                      AND p.status IN ('DRAFT', 'ISSUED')
                    """, UUID.class, foodId);
            String eventKey = "FOOD_STATUS_CHANGED:" + foodId + ":" + request.status() + ":" + System.currentTimeMillis();
            for (UUID docId : affectedDoctors) {
                if (docId != null && !docId.equals(user.clinicianId())) {
                    outbox.enqueue(docId, Channel.IN_APP, eventKey, Source.WORKFLOW, foodId);
                }
            }
        }
        return jdbc.queryForMap("SELECT id,status FROM nutrition.food WHERE id=?", foodId);
    }

    @PostMapping("/foods/versions/{versionId}/conversions")
    public Map<String, Object> conversion(@PathVariable UUID versionId, @Valid @RequestBody ConversionRequest request) {
        require(Role.DOCTOR, Role.HEAD_DOCTOR);
        jdbc.update("INSERT INTO nutrition.food_unit_conversion(food_version_id,unit_name,to_base_unit) VALUES (?,?,?) ON CONFLICT (food_version_id,unit_name) DO UPDATE SET to_base_unit=excluded.to_base_unit", versionId, request.unit(), request.toBaseUnit());
        return jdbc.queryForMap("SELECT * FROM nutrition.food_unit_conversion WHERE food_version_id=? AND unit_name=?", versionId, request.unit());
    }

    @PostMapping("/foods/versions/{versionId}/restrictions")
    public Map<String, Object> restriction(@PathVariable UUID versionId, @Valid @RequestBody RestrictionRequest request) {
        require(Role.DOCTOR, Role.HEAD_DOCTOR);
        if (request.reason().isBlank()) throw bad("REASON_REQUIRED", "Hạn chế món phải có lý do");
        UUID id = UUID.randomUUID();
        jdbc.update("INSERT INTO nutrition.food_restriction(id,food_version_id,condition_id,override_allowed,reason) VALUES (?,?,?,?,?)", id, versionId, request.conditionId(), request.overrideAllowed(), request.reason());
        return jdbc.queryForMap("SELECT * FROM nutrition.food_restriction WHERE id=?", id);
    }

    private void insertVersion(UUID id, UUID foodId, int number, FoodRequest r, CurrentUser user, String status) {
        if (user.clinicianId() == null) throw bad("CLINICIAN_REQUIRED", "Tài khoản chưa có hồ sơ bác sĩ");
        String imageUrl = (r.imageUrl() == null || r.imageUrl().isBlank()) ? null : r.imageUrl().trim();
        jdbc.update("""
                INSERT INTO nutrition.food_version(id,food_id,version_no,food_group_id,name,preparation,base_unit,
                base_quantity,kcal,protein_g,carb_g,fat_g,fiber_g,sugar_g,sodium_mg,cholesterol_mg,glycemic_index,
                proposed_by,status,image_url) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                id, foodId, number, r.foodGroupId(), r.name(), r.preparation(), r.baseUnit(), r.baseQuantity(), r.kcal(),
                r.proteinG(), r.carbG(), r.fatG(), r.fiberG(), r.sugarG(), r.sodiumMg(), r.cholesterolMg(),
                r.glycemicIndex(), user.clinicianId(), status, imageUrl);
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

    private Map<String, Object> foodVersion(UUID id) {
        try { return jdbc.queryForMap("SELECT * FROM nutrition.food_version WHERE id=?", id); }
        catch (Exception ex) { throw notFound("FOOD_VERSION_NOT_FOUND", "Không tìm thấy phiên bản món ăn"); }
    }

    private CurrentUser require(Role... roles) {
        CurrentUser user = SecurityContextHelper.requireCurrentUser();
        for (Role role : roles) if (user.role() == role) return user;
        throw new BusinessException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Bạn không có quyền thực hiện thao tác này");
    }
    private static BusinessException bad(String code, String message) { return new BusinessException(HttpStatus.BAD_REQUEST, code, message); }
    private static BusinessException notFound(String code, String message) { return new BusinessException(HttpStatus.NOT_FOUND, code, message); }

    public record GroupRequest(@NotBlank String name) {}
    public record ReviewRequest(@NotBlank String result, String note) {}
    public record StatusRequest(@NotBlank String status, String reason) {}
    public record ConversionRequest(@NotBlank String unit, @DecimalMin("0.0001") BigDecimal toBaseUnit) {}
    public record RestrictionRequest(UUID conditionId, boolean overrideAllowed, @NotBlank String reason) {}
    public record FoodGroupResponse(UUID id, String name, boolean active) {}
    public record UnitConversionView(String unitName, BigDecimal toBaseUnit) {}
    public record FoodResponse(UUID id, UUID foodId, int versionNo, UUID foodGroupId, String name, String preparation,
                               String baseUnit, BigDecimal baseQuantity, BigDecimal kcal, BigDecimal proteinG,
                               BigDecimal carbG, BigDecimal fatG, BigDecimal fiberG, BigDecimal sugarG,
                               BigDecimal sodiumMg, BigDecimal cholesterolMg, String status, String foodStatus,
                               List<String> unitConversions, String imageUrl,
                               List<UnitConversionView> unitConversionDetails) {}
    public record FoodRequest(@NotNull UUID foodGroupId, @NotBlank String name, String preparation,
                              @NotBlank String baseUnit, @DecimalMin("0.001") BigDecimal baseQuantity,
                              @DecimalMin("0") BigDecimal kcal, @DecimalMin("0") BigDecimal proteinG,
                              @DecimalMin("0") BigDecimal carbG, @DecimalMin("0") BigDecimal fatG,
                              BigDecimal fiberG, @DecimalMin("0") BigDecimal sugarG, @DecimalMin("0") BigDecimal sodiumMg,
                              BigDecimal cholesterolMg, BigDecimal glycemicIndex, String imageUrl) {}
}
