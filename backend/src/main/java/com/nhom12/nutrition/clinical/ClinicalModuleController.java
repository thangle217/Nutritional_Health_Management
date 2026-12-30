package com.nhom12.nutrition.clinical;

import com.nhom12.nutrition.auth.CurrentUser;
import com.nhom12.nutrition.auth.Role;
import com.nhom12.nutrition.auth.SecurityContextHelper;
import com.nhom12.nutrition.communication.NotificationOutboxService;
import com.nhom12.nutrition.communication.NotificationOutboxService.Channel;
import com.nhom12.nutrition.communication.NotificationOutboxService.Source;
import com.nhom12.nutrition.shared.error.BusinessException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.util.List;
import java.util.Map;
import java.util.UUID;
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
public class ClinicalModuleController {
    private final JdbcTemplate jdbc;
    private final NotificationOutboxService outbox;
    public ClinicalModuleController(JdbcTemplate jdbc, NotificationOutboxService outbox) {
        this.jdbc = jdbc;
        this.outbox = outbox;
    }

    @GetMapping("/condition-catalog")
    public List<CatalogResponse> conditions() {
        require(Role.PATIENT, Role.DOCTOR, Role.HEAD_DOCTOR);
        return jdbc.query("SELECT id, name FROM nutrition.condition_catalog ORDER BY name",
                (rs, n) -> new CatalogResponse(rs.getObject("id", UUID.class), rs.getString("name")));
    }

    @GetMapping("/allergens")
    public List<CatalogResponse> allergens() {
        require(Role.PATIENT, Role.DOCTOR, Role.HEAD_DOCTOR);
        return jdbc.query("SELECT id, name FROM nutrition.allergen ORDER BY name",
                (rs, n) -> new CatalogResponse(rs.getObject("id", UUID.class), rs.getString("name")));
    }

    private static final String DECLARATION_SELECT = """
            SELECT hd.id, hd.patient_id, u.full_name AS patient_name,
                   hd.kind, hd.condition_id, cc.name AS condition_name,
                   hd.allergen_id, al.name AS allergen_name,
                   hd.patient_description, hd.status, hd.severity, hd.submitted_at
            FROM nutrition.health_declaration hd
            JOIN nutrition.app_user u ON u.id = hd.patient_id
            LEFT JOIN nutrition.condition_catalog cc ON cc.id = hd.condition_id
            LEFT JOIN nutrition.allergen al ON al.id = hd.allergen_id
            """;

    @GetMapping("/patients/me/declarations")
    public List<DeclarationResponse> myDeclarations() {
        CurrentUser user = require(Role.PATIENT);
        return jdbc.queryForList(DECLARATION_SELECT + " WHERE hd.patient_id=? ORDER BY hd.submitted_at DESC", user.patientId())
                .stream().map(this::declarationResponse).toList();
    }

    @PostMapping("/patients/me/declarations")
    @Transactional
    public DeclarationResponse create(@Valid @RequestBody DeclarationRequest r) {
        CurrentUser user = require(Role.PATIENT);
        String kind = r.kind().trim().toUpperCase();
        if (!List.of("CONDITION", "ALLERGY").contains(kind)) {
            throw bad("INVALID_DECLARATION_KIND", "Loại khai báo phải là CONDITION hoặc ALLERGY");
        }
        boolean hasDescription = r.description() != null && !r.description().isBlank();
        String severity = null;
        if ("CONDITION".equals(kind)) {
            if (r.allergenId() != null) {
                throw bad("INVALID_DECLARATION_PAYLOAD", "Khai báo bệnh lý không được đính kèm mã dị nguyên");
            }
            if (r.conditionId() == null && !hasDescription) {
                throw bad("DECLARATION_DETAIL_REQUIRED", "Vui lòng chọn bệnh lý từ danh mục hoặc nhập mô tả chi tiết");
            }
        } else {
            if (r.conditionId() != null) {
                throw bad("INVALID_DECLARATION_PAYLOAD", "Khai báo dị ứng không được đính kèm mã bệnh lý");
            }
            if (r.allergenId() == null && !hasDescription) {
                throw bad("DECLARATION_DETAIL_REQUIRED", "Vui lòng chọn dị nguyên từ danh mục hoặc nhập mô tả chi tiết");
            }
            severity = (r.severity() == null || r.severity().isBlank()) ? "UNKNOWN" : r.severity().trim().toUpperCase();
            if (!List.of("UNKNOWN", "NON_CRITICAL", "CRITICAL").contains(severity)) {
                throw bad("INVALID_SEVERITY", "Mức độ dị ứng không hợp lệ");
            }
        }
        UUID id = UUID.randomUUID();
        jdbc.update("""
                INSERT INTO nutrition.health_declaration(id,patient_id,kind,condition_id,allergen_id,patient_description,severity)
                VALUES (?,?,?,?,?,?,?)""",
                id, user.patientId(), kind, r.conditionId(), r.allergenId(),
                hasDescription ? r.description().trim() : null, severity);
        UUID activeDoctorId = findActiveDoctorId(user.patientId());
        String eventKey = "DECLARATION_SUBMITTED:" + id;
        if (activeDoctorId != null) {
            outbox.enqueue(activeDoctorId, Channel.IN_APP, eventKey, Source.WORKFLOW, id);
        } else {
            for (UUID headDoctorId : findActiveHeadDoctorIds()) {
                outbox.enqueue(headDoctorId, Channel.IN_APP, eventKey, Source.WORKFLOW, id);
            }
        }
        return declarationResponse(jdbc.queryForMap(DECLARATION_SELECT + " WHERE hd.id=?", id));
    }

    @GetMapping("/declarations")
    public List<DeclarationResponse> assignedDeclarations(@RequestParam(required = false) String status) {
        CurrentUser user = require(Role.DOCTOR, Role.HEAD_DOCTOR);
        String normalizedStatus = (status == null || status.isBlank()) ? null : status.trim().toUpperCase();
        if (normalizedStatus != null && !List.of("OPEN", "PENDING", "NEEDS_INFORMATION", "CONFIRMED", "DECLINED", "INACTIVE", "ALL").contains(normalizedStatus)) {
            throw bad("INVALID_STATUS_FILTER", "Bộ lọc trạng thái khai báo không hợp lệ");
        }
        if (user.role() == Role.HEAD_DOCTOR) {
            if (normalizedStatus == null || "OPEN".equals(normalizedStatus)) {
                return jdbc.queryForList(DECLARATION_SELECT + " WHERE hd.status IN ('PENDING','NEEDS_INFORMATION') ORDER BY hd.submitted_at DESC")
                        .stream().map(this::declarationResponse).toList();
            }
            if ("ALL".equals(normalizedStatus)) {
                return jdbc.queryForList(DECLARATION_SELECT + " ORDER BY hd.submitted_at DESC")
                        .stream().map(this::declarationResponse).toList();
            }
            return jdbc.queryForList(DECLARATION_SELECT + " WHERE hd.status = ? ORDER BY hd.submitted_at DESC", normalizedStatus)
                    .stream().map(this::declarationResponse).toList();
        }
        String doctorBase = DECLARATION_SELECT + """
                JOIN nutrition.assignment a ON a.patient_id=hd.patient_id
                WHERE a.doctor_id=? AND a.status='TRACKING' AND a.ended_at IS NULL
                """;
        if ("OPEN".equals(normalizedStatus)) {
            return jdbc.queryForList(doctorBase + " AND hd.status IN ('PENDING','NEEDS_INFORMATION') ORDER BY hd.submitted_at DESC", user.clinicianId())
                    .stream().map(this::declarationResponse).toList();
        }
        if (normalizedStatus != null && !"ALL".equals(normalizedStatus)) {
            return jdbc.queryForList(doctorBase + " AND hd.status = ? ORDER BY hd.submitted_at DESC", user.clinicianId(), normalizedStatus)
                    .stream().map(this::declarationResponse).toList();
        }
        return jdbc.queryForList(doctorBase + " ORDER BY hd.submitted_at DESC", user.clinicianId())
                .stream().map(this::declarationResponse).toList();
    }

    @PostMapping("/declarations/{id}/reviews")
    @Transactional
    public DeclarationResponse review(@PathVariable UUID id, @Valid @RequestBody ReviewRequest r) {
        CurrentUser user = require(Role.DOCTOR, Role.HEAD_DOCTOR);
        String result = r.result().trim().toUpperCase();
        if (!List.of("CONFIRMED", "NEEDS_INFORMATION", "DECLINED", "INACTIVE").contains(result)) {
            throw bad("INVALID_REVIEW_RESULT", "Kết quả duyệt khai báo không hợp lệ");
        }
        if (List.of("NEEDS_INFORMATION", "DECLINED").contains(result) && (r.reply() == null || r.reply().isBlank())) {
            throw bad("REPLY_REQUIRED", "Bắt buộc nhập phản hồi/lý do khi yêu cầu bổ sung hoặc từ chối");
        }
        Map<String, Object> declaration = declaration(id);
        String currentStatus = (String) declaration.get("status");
        if (!List.of("PENDING", "NEEDS_INFORMATION").contains(currentStatus) && !"INACTIVE".equals(result)) {
            throw new BusinessException(HttpStatus.CONFLICT, "DECLARATION_ALREADY_REVIEWED",
                    "Khai báo này đã được xử lý trước đó");
        }
        UUID patientId = (UUID) declaration.get("patient_id");
        if (user.role() == Role.DOCTOR) {
            Integer allowed = jdbc.queryForObject("""
                    SELECT count(*) FROM nutrition.assignment WHERE patient_id=? AND doctor_id=? AND status='TRACKING'""", Integer.class, patientId, user.clinicianId());
            if (allowed == null || allowed == 0) throw forbidden();
        }
        String severity = null;
        if ("ALLERGY".equals(declaration.get("kind")) && r.severity() != null && !r.severity().isBlank()) {
            severity = r.severity().trim().toUpperCase();
            if (!List.of("UNKNOWN", "NON_CRITICAL", "CRITICAL").contains(severity)) {
                throw bad("INVALID_SEVERITY", "Mức độ dị ứng không hợp lệ");
            }
        }
        UUID reviewId = UUID.randomUUID();
        jdbc.update("INSERT INTO nutrition.declaration_review(id,declaration_id,clinician_id,result,severity,patient_reply) VALUES (?,?,?,?,?,?)",
                reviewId, id, user.clinicianId(), result, severity, r.reply() == null ? null : r.reply().trim());
        jdbc.update("UPDATE nutrition.health_declaration SET status=?, severity=COALESCE(?,severity) WHERE id=?", result, severity, id);
        outbox.enqueue(patientId, Channel.IN_APP, "DECLARATION_REVIEWED:" + id + ":" + reviewId, Source.WORKFLOW, id);
        if ("CONFIRMED".equals(result) && "ALLERGY".equals(declaration.get("kind"))) {
            List<UUID> createdReviewIds = jdbc.queryForList("""
                    INSERT INTO nutrition.food_safety_review(id,patient_id,declaration_id,day_id,plan_date,assignee_id)
                    SELECT gen_random_uuid(), hd.patient_id, hd.id, apd.day_id, apd.plan_date, ?
                    FROM nutrition.health_declaration hd
                    JOIN nutrition.applied_prescription_day apd ON apd.patient_id=hd.patient_id
                    JOIN nutrition.prescription_item pi ON pi.day_id=apd.day_id
                    JOIN nutrition.food_allergen fa ON fa.food_version_id=pi.food_version_id AND fa.allergen_id=hd.allergen_id
                    WHERE hd.id=?
                      AND apd.plan_date >= (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
                    ON CONFLICT (declaration_id,day_id) DO NOTHING
                    RETURNING id""", UUID.class, user.clinicianId(), id);
            UUID targetDoctor = findActiveDoctorId(patientId);
            if (targetDoctor == null) {
                targetDoctor = user.clinicianId();
            }
            for (UUID fsrId : createdReviewIds) {
                if (targetDoctor != null) {
                    outbox.enqueue(targetDoctor, Channel.IN_APP, "SAFETY_REVIEW:" + fsrId, Source.SAFETY_REVIEW, fsrId);
                }
            }
        }
        return declarationResponse(jdbc.queryForMap(DECLARATION_SELECT + " WHERE hd.id=?", id));
    }

    @GetMapping("/food-safety-reviews")
    public List<SafetyReviewResponse> safetyReviews() {
        CurrentUser user = require(Role.DOCTOR, Role.HEAD_DOCTOR);
        String select = """
                SELECT fsr.id, fsr.patient_id, u.full_name AS patient_name, fsr.declaration_id,
                       fsr.day_id, fsr.plan_date, fsr.state, fsr.created_at, fsr.resolution
                FROM nutrition.food_safety_review fsr
                JOIN nutrition.app_user u ON u.id = fsr.patient_id
                """;
        if (user.role() == Role.HEAD_DOCTOR) {
            return jdbc.queryForList(select + " WHERE fsr.state <> 'CLOSED' ORDER BY fsr.created_at")
                    .stream().map(this::safetyResponse).toList();
        }
        return jdbc.queryForList(select + """
                JOIN nutrition.assignment a ON a.patient_id=fsr.patient_id
                WHERE a.doctor_id=? AND a.status='TRACKING' AND a.ended_at IS NULL AND fsr.state <> 'CLOSED'
                """, user.clinicianId()).stream().map(this::safetyResponse).toList();
    }

    @PostMapping("/food-safety-reviews/{id}/resolve")
    public SafetyReviewResponse resolve(@PathVariable UUID id, @Valid @RequestBody ResolveRequest r) {
        CurrentUser user = require(Role.DOCTOR, Role.HEAD_DOCTOR);
        int count = user.role() == Role.HEAD_DOCTOR
                ? jdbc.update("UPDATE nutrition.food_safety_review SET state='CLOSED',resolved_at=now(),resolution=?,assignee_id=? WHERE id=? AND state <> 'CLOSED'", r.resolution(), user.clinicianId(), id)
                : jdbc.update("""
                    UPDATE nutrition.food_safety_review fsr SET state='CLOSED',resolved_at=now(),resolution=?,assignee_id=?
                    WHERE fsr.id=? AND fsr.state <> 'CLOSED' AND EXISTS (SELECT 1 FROM nutrition.assignment a WHERE a.patient_id=fsr.patient_id AND a.doctor_id=? AND a.status='TRACKING')""", r.resolution(), user.clinicianId(), id, user.clinicianId());
        if (count == 0) {
            List<String> states = jdbc.queryForList(
                    "SELECT state FROM nutrition.food_safety_review WHERE id=?", String.class, id);
            if (!states.isEmpty() && "CLOSED".equals(states.get(0))) {
                throw new BusinessException(HttpStatus.CONFLICT, "SAFETY_REVIEW_ALREADY_CLOSED",
                        "Mục rà soát an toàn này đã được đóng trước đó");
            }
            throw forbidden();
        }
        return safetyResponse(jdbc.queryForMap("""
                SELECT fsr.id, fsr.patient_id, u.full_name AS patient_name, fsr.declaration_id,
                       fsr.day_id, fsr.plan_date, fsr.state, fsr.created_at, fsr.resolution
                FROM nutrition.food_safety_review fsr
                JOIN nutrition.app_user u ON u.id = fsr.patient_id
                WHERE fsr.id=?
                """, id));
    }

    private UUID findActiveDoctorId(UUID patientId) {
        List<UUID> doctors = jdbc.queryForList("""
                SELECT doctor_id FROM nutrition.assignment
                WHERE patient_id = ? AND ended_at IS NULL
                ORDER BY started_at DESC LIMIT 1
                """, UUID.class, patientId);
        return doctors.isEmpty() ? null : doctors.get(0);
    }
    private List<UUID> findActiveHeadDoctorIds() {
        return jdbc.queryForList(
                "SELECT id FROM nutrition.app_user WHERE role = 'HEAD_DOCTOR' AND status = 'ACTIVE'",
                UUID.class
        );
    }
    private Map<String,Object> declaration(UUID id) { try { return jdbc.queryForMap("SELECT * FROM nutrition.health_declaration WHERE id=?", id); } catch (Exception e) { throw new BusinessException(HttpStatus.NOT_FOUND,"DECLARATION_NOT_FOUND","Không tìm thấy khai báo"); } }
    private DeclarationResponse declarationResponse(Map<String, Object> row) {
        String catalogName = row.get("condition_name") != null
                ? (String) row.get("condition_name")
                : (String) row.get("allergen_name");
        return new DeclarationResponse(
                (UUID) row.get("id"), (UUID) row.get("patient_id"), (String) row.get("patient_name"),
                (String) row.get("kind"), (UUID) row.get("condition_id"), (UUID) row.get("allergen_id"),
                catalogName, (String) row.get("patient_description"), (String) row.get("status"),
                (String) row.get("severity"), row.get("submitted_at") == null ? null : row.get("submitted_at").toString());
    }
    private SafetyReviewResponse safetyResponse(Map<String, Object> row) {
        return new SafetyReviewResponse(
                (UUID) row.get("id"), (UUID) row.get("patient_id"), (String) row.get("patient_name"),
                (UUID) row.get("declaration_id"), (UUID) row.get("day_id"),
                row.get("plan_date") == null ? null : row.get("plan_date").toString(),
                (String) row.get("state"), row.get("created_at") == null ? null : row.get("created_at").toString(),
                (String) row.get("resolution"));
    }
    private CurrentUser require(Role... roles) { CurrentUser u=SecurityContextHelper.requireCurrentUser(); for(Role r:roles) if(u.role()==r) return u; throw forbidden(); }
    private static BusinessException bad(String code, String message) { return new BusinessException(HttpStatus.BAD_REQUEST, code, message); }
    private static BusinessException forbidden() { return new BusinessException(HttpStatus.FORBIDDEN,"FORBIDDEN","Bạn không có quyền trên hồ sơ này"); }
    public record DeclarationRequest(@NotBlank String kind, UUID conditionId, UUID allergenId, String description, String severity) {}
    public record ReviewRequest(@NotBlank String result, String severity, String reply) {}
    public record ResolveRequest(@NotBlank String resolution) {}
    public record CatalogResponse(UUID id, String name) {}
    public record DeclarationResponse(UUID id, UUID patientId, String patientName, String kind, UUID conditionId,
                                      UUID allergenId, String catalogName, String patientDescription,
                                      String status, String severity, String submittedAt) {}
    public record SafetyReviewResponse(UUID id, UUID patientId, String patientName, UUID declarationId, UUID dayId,
                                       String planDate, String state, String createdAt, String resolution) {}
}
