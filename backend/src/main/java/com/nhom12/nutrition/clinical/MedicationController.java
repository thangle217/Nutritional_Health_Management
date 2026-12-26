package com.nhom12.nutrition.clinical;

import com.nhom12.nutrition.auth.CurrentUser;
import com.nhom12.nutrition.auth.Role;
import com.nhom12.nutrition.auth.SecurityContextHelper;
import com.nhom12.nutrition.shared.error.BusinessException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import java.sql.ResultSet;
import java.util.List;
import java.util.UUID;
import org.springframework.dao.EmptyResultDataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
public class MedicationController {

    private final JdbcTemplate jdbc;

    public MedicationController(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @GetMapping("/medications/catalog")
    public List<MedicationCatalogItem> catalog() {
        require(Role.PATIENT, Role.DOCTOR, Role.HEAD_DOCTOR);
        return jdbc.query(
                "SELECT id, name, drug_class FROM nutrition.medication_catalog WHERE active = true ORDER BY name",
                (rs, i) -> new MedicationCatalogItem(
                        rs.getObject("id", UUID.class),
                        rs.getString("name"),
                        rs.getString("drug_class")));
    }

    @GetMapping("/patients/me/medications")
    public List<PatientMedicationView> myMedications() {
        CurrentUser user = require(Role.PATIENT);
        return listForPatient(user.patientId());
    }

    @GetMapping("/patients/{patientId}/medications")
    public List<PatientMedicationView> patientMedications(@PathVariable UUID patientId) {
        CurrentUser user = require(Role.DOCTOR, Role.HEAD_DOCTOR);
        enforceDoctorAccess(user, patientId);
        return listForPatient(patientId);
    }

    @PostMapping("/patients/me/medications")
    @Transactional
    @ResponseStatus(HttpStatus.CREATED)
    public PatientMedicationView addMyMedication(@Valid @RequestBody AddMedicationRequest req) {
        CurrentUser user = require(Role.PATIENT);
        return insertMedication(user.patientId(), user.userId(), req);
    }

    @PostMapping("/patients/{patientId}/medications")
    @Transactional
    @ResponseStatus(HttpStatus.CREATED)
    public PatientMedicationView addPatientMedication(@PathVariable UUID patientId,
                                                      @Valid @RequestBody AddMedicationRequest req) {
        CurrentUser user = require(Role.DOCTOR, Role.HEAD_DOCTOR);
        enforceDoctorAccess(user, patientId);
        return insertMedication(patientId, user.userId(), req);
    }

    @DeleteMapping("/medications/{id}")
    @Transactional
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deactivate(@PathVariable UUID id) {
        CurrentUser user = require(Role.PATIENT, Role.DOCTOR, Role.HEAD_DOCTOR);
        UUID ownerPatientId;
        try {
            ownerPatientId = jdbc.queryForObject(
                    "SELECT patient_id FROM nutrition.patient_medication WHERE id = ? AND active = true",
                    UUID.class, id);
        } catch (EmptyResultDataAccessException ex) {
            throw new BusinessException(HttpStatus.NOT_FOUND, "MEDICATION_NOT_FOUND", "Không tìm thấy thuốc đang dùng");
        }
        if (user.role() == Role.PATIENT && !ownerPatientId.equals(user.patientId())) {
            throw forbidden();
        }
        if (user.role() == Role.DOCTOR) {
            enforceDoctorAccess(user, ownerPatientId);
        }
        jdbc.update("UPDATE nutrition.patient_medication SET active = false, updated_at = now() WHERE id = ?", id);
    }

    @GetMapping("/patients/me/drug-food-interactions")
    public List<DrugFoodInteractionView> myInteractions(@RequestParam(required = false) UUID foodVersionId) {
        CurrentUser user = require(Role.PATIENT);
        return findInteractions(user.patientId(), foodVersionId);
    }

    @GetMapping("/patients/{patientId}/drug-food-interactions")
    public List<DrugFoodInteractionView> patientInteractions(@PathVariable UUID patientId,
                                                             @RequestParam(required = false) UUID foodVersionId) {
        CurrentUser user = require(Role.DOCTOR, Role.HEAD_DOCTOR);
        enforceDoctorAccess(user, patientId);
        return findInteractions(patientId, foodVersionId);
    }

    private List<PatientMedicationView> listForPatient(UUID patientId) {
        return jdbc.query("""
                SELECT pm.id, pm.patient_id, pm.medication_id, pm.medication_name,
                       mc.drug_class, pm.dosage, pm.schedule_note, pm.active, pm.created_at
                FROM nutrition.patient_medication pm
                LEFT JOIN nutrition.medication_catalog mc ON mc.id = pm.medication_id
                WHERE pm.patient_id = ? AND pm.active = true
                ORDER BY pm.created_at DESC
                """, (ResultSet rs, int i) -> new PatientMedicationView(
                rs.getObject("id", UUID.class),
                rs.getObject("patient_id", UUID.class),
                rs.getObject("medication_id", UUID.class),
                rs.getString("medication_name"),
                rs.getString("drug_class"),
                rs.getString("dosage"),
                rs.getString("schedule_note"),
                rs.getBoolean("active"),
                rs.getTimestamp("created_at") == null ? null : rs.getTimestamp("created_at").toInstant().toString()),
                patientId);
    }

    private PatientMedicationView insertMedication(UUID patientId, UUID actorId, AddMedicationRequest req) {
        String name = req.medicationName().trim();
        UUID medId = req.medicationId();
        if (medId != null) {
            try {
                String catalogName = jdbc.queryForObject(
                        "SELECT name FROM nutrition.medication_catalog WHERE id = ?", String.class, medId);
                if (name.isBlank()) name = catalogName;
            } catch (EmptyResultDataAccessException ex) {
                throw new BusinessException(HttpStatus.BAD_REQUEST, "MEDICATION_NOT_FOUND", "Thuốc không có trong danh mục");
            }
        }
        if (name.isBlank()) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "MEDICATION_NAME_REQUIRED", "Vui lòng nhập tên thuốc");
        }
        UUID id = UUID.randomUUID();
        jdbc.update("""
                INSERT INTO nutrition.patient_medication
                    (id, patient_id, medication_id, medication_name, dosage, schedule_note, active, recorded_by)
                VALUES (?, ?, ?, ?, ?, ?, true, ?)
                """, id, patientId, medId, name,
                req.dosage() == null || req.dosage().isBlank() ? null : req.dosage().trim(),
                req.scheduleNote() == null || req.scheduleNote().isBlank() ? null : req.scheduleNote().trim(),
                actorId);
        return listForPatient(patientId).stream().filter(m -> m.id().equals(id)).findFirst().orElseThrow();
    }

    private List<DrugFoodInteractionView> findInteractions(UUID patientId, UUID foodVersionId) {
        if (foodVersionId != null) {
            return jdbc.query("""
                    SELECT DISTINCT pm.medication_name, fv.name AS food_name, dfi.severity, dfi.guidance
                    FROM nutrition.patient_medication pm
                    JOIN nutrition.drug_food_interaction dfi ON dfi.medication_id = pm.medication_id
                    JOIN nutrition.food_version fv ON fv.id = ?
                    WHERE pm.patient_id = ? AND pm.active = true
                      AND (
                          (dfi.food_group_id IS NOT NULL AND dfi.food_group_id = fv.food_group_id)
                          OR (dfi.food_keyword IS NOT NULL AND lower(fv.name) LIKE '%' || lower(dfi.food_keyword) || '%')
                      )
                    ORDER BY dfi.severity ASC, pm.medication_name ASC
                    """, (rs, i) -> new DrugFoodInteractionView(
                    rs.getString("medication_name"),
                    rs.getString("food_name"),
                    rs.getString("severity"),
                    rs.getString("guidance")), foodVersionId, patientId);
        }
        return jdbc.query("""
                SELECT DISTINCT pm.medication_name,
                       COALESCE(dfi.food_keyword, fg.name, 'Nhóm thực phẩm') AS food_name,
                       dfi.severity, dfi.guidance
                FROM nutrition.patient_medication pm
                JOIN nutrition.drug_food_interaction dfi ON dfi.medication_id = pm.medication_id
                LEFT JOIN nutrition.food_group fg ON fg.id = dfi.food_group_id
                WHERE pm.patient_id = ? AND pm.active = true
                ORDER BY dfi.severity ASC, pm.medication_name ASC
                """, (rs, i) -> new DrugFoodInteractionView(
                rs.getString("medication_name"),
                rs.getString("food_name"),
                rs.getString("severity"),
                rs.getString("guidance")), patientId);
    }

    private void enforceDoctorAccess(CurrentUser user, UUID patientId) {
        if (user.role() == Role.HEAD_DOCTOR) return;
        Integer count = jdbc.queryForObject("""
                SELECT count(*) FROM nutrition.assignment
                WHERE doctor_id = ? AND patient_id = ? AND ended_at IS NULL
                """, Integer.class, user.clinicianId(), patientId);
        if (count == null || count == 0) throw forbidden();
    }

    private CurrentUser require(Role... roles) {
        CurrentUser u = SecurityContextHelper.requireCurrentUser();
        for (Role r : roles) if (u.role() == r) return u;
        throw forbidden();
    }

    private static BusinessException forbidden() {
        return new BusinessException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Bạn không có quyền truy cập thông tin thuốc này");
    }

    public record MedicationCatalogItem(UUID id, String name, String drugClass) {}
    public record AddMedicationRequest(UUID medicationId, @NotBlank String medicationName, String dosage, String scheduleNote) {}
    public record PatientMedicationView(UUID id, UUID patientId, UUID medicationId, String medicationName,
                                        String drugClass, String dosage, String scheduleNote, boolean active, String createdAt) {}
    public record DrugFoodInteractionView(String medicationName, String foodName, String severity, String guidance) {}
}
