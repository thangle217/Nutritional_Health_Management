package com.nhom12.nutrition.clinical;

import com.nhom12.nutrition.auth.CurrentUser;
import com.nhom12.nutrition.auth.Role;
import com.nhom12.nutrition.auth.SecurityContextHelper;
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
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
public class ClinicalModuleController {
    private final JdbcTemplate jdbc;
    public ClinicalModuleController(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @GetMapping("/patients/me/declarations")
    public List<Map<String, Object>> myDeclarations() {
        CurrentUser user = require(Role.PATIENT);
        return jdbc.queryForList("SELECT * FROM nutrition.health_declaration WHERE patient_id=? ORDER BY submitted_at DESC", user.patientId());
    }

    @PostMapping("/patients/me/declarations")
    @Transactional
    public Map<String, Object> create(@Valid @RequestBody DeclarationRequest r) {
        CurrentUser user = require(Role.PATIENT);
        UUID id = UUID.randomUUID();
        jdbc.update("""
                INSERT INTO nutrition.health_declaration(id,patient_id,kind,condition_id,allergen_id,patient_description,severity)
                VALUES (?,?,?,?,?,?,?)""", id, user.patientId(), r.kind(), r.conditionId(), r.allergenId(), r.description(), r.severity());
        return jdbc.queryForMap("SELECT * FROM nutrition.health_declaration WHERE id=?", id);
    }

    @GetMapping("/declarations")
    public List<Map<String, Object>> assignedDeclarations() {
        CurrentUser user = require(Role.DOCTOR, Role.HEAD_DOCTOR);
        if (user.role() == Role.HEAD_DOCTOR) {
            return jdbc.queryForList("SELECT * FROM nutrition.health_declaration WHERE status IN ('PENDING','NEEDS_INFORMATION') ORDER BY submitted_at");
        }
        return jdbc.queryForList("""
                SELECT hd.* FROM nutrition.health_declaration hd
                JOIN nutrition.assignment a ON a.patient_id=hd.patient_id
                WHERE a.doctor_id=? AND a.status='TRACKING'
                ORDER BY hd.submitted_at
                """, user.clinicianId());
    }

    @PostMapping("/declarations/{id}/reviews")
    @Transactional
    public Map<String, Object> review(@PathVariable UUID id, @Valid @RequestBody ReviewRequest r) {
        CurrentUser user = require(Role.DOCTOR, Role.HEAD_DOCTOR);
        Map<String, Object> declaration = declaration(id);
        UUID patientId = (UUID) declaration.get("patient_id");
        if (user.role() == Role.DOCTOR) {
            Integer allowed = jdbc.queryForObject("""
                    SELECT count(*) FROM nutrition.assignment WHERE patient_id=? AND doctor_id=? AND status='TRACKING'""", Integer.class, patientId, user.clinicianId());
            if (allowed == null || allowed == 0) throw forbidden();
        }
        jdbc.update("INSERT INTO nutrition.declaration_review(id,declaration_id,clinician_id,result,severity,patient_reply) VALUES (?,?,?,?,?,?)",
                UUID.randomUUID(), id, user.clinicianId(), r.result(), r.severity(), r.reply());
        jdbc.update("UPDATE nutrition.health_declaration SET status=?, severity=COALESCE(?,severity) WHERE id=?", r.result(), r.severity(), id);
        if ("CONFIRMED".equals(r.result()) && "ALLERGY".equals(declaration.get("kind"))) {
            jdbc.update("""
                    INSERT INTO nutrition.food_safety_review(id,patient_id,declaration_id,day_id,plan_date,assignee_id)
                    SELECT gen_random_uuid(), hd.patient_id, hd.id, apd.day_id, apd.plan_date, ?
                    FROM nutrition.health_declaration hd
                    JOIN nutrition.applied_prescription_day apd ON apd.patient_id=hd.patient_id
                    JOIN nutrition.prescription_item pi ON pi.day_id=apd.day_id
                    JOIN nutrition.food_allergen fa ON fa.food_version_id=pi.food_version_id AND fa.allergen_id=hd.allergen_id
                    WHERE hd.id=?
                    ON CONFLICT (declaration_id,day_id) DO NOTHING""", user.clinicianId(), id);
        }
        return jdbc.queryForMap("SELECT * FROM nutrition.health_declaration WHERE id=?", id);
    }

    @GetMapping("/food-safety-reviews")
    public List<Map<String, Object>> safetyReviews() {
        CurrentUser user = require(Role.DOCTOR, Role.HEAD_DOCTOR);
        if (user.role() == Role.HEAD_DOCTOR) return jdbc.queryForList("SELECT * FROM nutrition.food_safety_review WHERE state <> 'CLOSED' ORDER BY created_at");
        return jdbc.queryForList("""
                SELECT fsr.* FROM nutrition.food_safety_review fsr JOIN nutrition.assignment a ON a.patient_id=fsr.patient_id
                WHERE a.doctor_id=? AND a.status='TRACKING' AND fsr.state <> 'CLOSED'""", user.clinicianId());
    }

    @PostMapping("/food-safety-reviews/{id}/resolve")
    public Map<String, Object> resolve(@PathVariable UUID id, @Valid @RequestBody ResolveRequest r) {
        CurrentUser user = require(Role.DOCTOR, Role.HEAD_DOCTOR);
        int count = user.role() == Role.HEAD_DOCTOR
                ? jdbc.update("UPDATE nutrition.food_safety_review SET state='CLOSED',resolved_at=now(),resolution=?,assignee_id=? WHERE id=?", r.resolution(), user.clinicianId(), id)
                : jdbc.update("""
                    UPDATE nutrition.food_safety_review fsr SET state='CLOSED',resolved_at=now(),resolution=?,assignee_id=?
                    WHERE fsr.id=? AND EXISTS (SELECT 1 FROM nutrition.assignment a WHERE a.patient_id=fsr.patient_id AND a.doctor_id=? AND a.status='TRACKING')""", r.resolution(), user.clinicianId(), id, user.clinicianId());
        if (count == 0) throw forbidden();
        return jdbc.queryForMap("SELECT * FROM nutrition.food_safety_review WHERE id=?", id);
    }

    private Map<String,Object> declaration(UUID id) { try { return jdbc.queryForMap("SELECT * FROM nutrition.health_declaration WHERE id=?", id); } catch (Exception e) { throw new BusinessException(HttpStatus.NOT_FOUND,"DECLARATION_NOT_FOUND","Không tìm thấy khai báo"); } }
    private CurrentUser require(Role... roles) { CurrentUser u=SecurityContextHelper.requireCurrentUser(); for(Role r:roles) if(u.role()==r) return u; throw forbidden(); }
    private static BusinessException forbidden() { return new BusinessException(HttpStatus.FORBIDDEN,"FORBIDDEN","Bạn không có quyền trên hồ sơ này"); }
    public record DeclarationRequest(@NotBlank String kind, UUID conditionId, UUID allergenId, String description, String severity) {}
    public record ReviewRequest(@NotBlank String result, String severity, String reply) {}
    public record ResolveRequest(@NotBlank String resolution) {}
}
