package com.nhom12.nutrition.patient;

import java.math.BigDecimal;
import java.sql.Date;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class PatientProfileStore {

    private final JdbcTemplate jdbc;

    public PatientProfileStore(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<PatientProfileDtos.ProfileResponse> findProfile(UUID patientId) {
        return jdbc.query("""
                SELECT u.id AS user_id,
                       u.full_name,
                       u.email,
                       u.phone,
                       u.email_verified_at,
                       u.phone_verified_at,
                       p.id AS patient_id,
                       p.patient_code,
                       p.joined_on,
                       p.date_of_birth,
                       p.sex,
                       p.address,
                       p.baseline_height_cm,
                       p.baseline_weight_kg,
                       p.baseline_bmi,
                       p.activity_level,
                       p.goals,
                       p.medical_history,
                       EXISTS(
                           SELECT 1
                           FROM nutrition.assignment a
                           WHERE a.patient_id = p.id
                             AND a.ended_at IS NULL
                             AND a.status IN ('TRACKING', 'PAUSED')
                       ) AS full_portal
                FROM nutrition.patient p
                JOIN nutrition.app_user u ON u.id = p.id
                WHERE p.id = ?
                """, this::mapProfile, patientId).stream().findFirst();
    }

    public int updateUserFullName(UUID userId, String fullName) {
        return jdbc.update("UPDATE nutrition.app_user SET full_name = ? WHERE id = ?", fullName, userId);
    }

    public int updatePatientBasics(
            UUID patientId,
            LocalDate dateOfBirth,
            String sex,
            String address,
            BigDecimal baselineHeightCm,
            BigDecimal baselineWeightKg,
            String activityLevel,
            String goals,
            String medicalHistory
    ) {
        return jdbc.update("""
                UPDATE nutrition.patient
                SET date_of_birth = ?,
                    sex = ?,
                    address = ?,
                    baseline_height_cm = ?,
                    baseline_weight_kg = ?,
                    activity_level = ?,
                    goals = ?,
                    medical_history = ?
                WHERE id = ?
                """,
                dateOfBirth == null ? null : Date.valueOf(dateOfBirth),
                sex,
                address,
                baselineHeightCm,
                baselineWeightKg,
                activityLevel,
                goals,
                medicalHistory,
                patientId
        );
    }

    public List<PatientProfileDtos.CatalogItem> listConditions() {
        return jdbc.query(
                "SELECT id, name FROM nutrition.condition_catalog ORDER BY name ASC",
                (rs, row) -> new PatientProfileDtos.CatalogItem(rs.getObject("id", UUID.class), rs.getString("name"))
        );
    }

    public List<PatientProfileDtos.CatalogItem> listAllergens() {
        return jdbc.query(
                "SELECT id, name FROM nutrition.allergen ORDER BY name ASC",
                (rs, row) -> new PatientProfileDtos.CatalogItem(rs.getObject("id", UUID.class), rs.getString("name"))
        );
    }

    public boolean conditionExists(UUID conditionId) {
        return Boolean.TRUE.equals(jdbc.queryForObject(
                "SELECT EXISTS(SELECT 1 FROM nutrition.condition_catalog WHERE id = ?)",
                Boolean.class,
                conditionId
        ));
    }

    public boolean allergenExists(UUID allergenId) {
        return Boolean.TRUE.equals(jdbc.queryForObject(
                "SELECT EXISTS(SELECT 1 FROM nutrition.allergen WHERE id = ?)",
                Boolean.class,
                allergenId
        ));
    }

    public List<PatientProfileDtos.DeclarationSummary> listDeclarations(UUID patientId) {
        return jdbc.query("""
                SELECT d.id,
                       d.kind,
                       d.condition_id,
                       c.name AS condition_name,
                       d.allergen_id,
                       a.name AS allergen_name,
                       d.patient_description,
                       d.status,
                       d.severity,
                       d.submitted_at
                FROM nutrition.health_declaration d
                LEFT JOIN nutrition.condition_catalog c ON c.id = d.condition_id
                LEFT JOIN nutrition.allergen a ON a.id = d.allergen_id
                WHERE d.patient_id = ?
                ORDER BY d.submitted_at DESC, d.id DESC
                """, (rs, row) -> new PatientProfileDtos.DeclarationSummary(
                rs.getObject("id", UUID.class),
                rs.getString("kind"),
                rs.getObject("condition_id", UUID.class),
                rs.getString("condition_name"),
                rs.getObject("allergen_id", UUID.class),
                rs.getString("allergen_name"),
                rs.getString("patient_description"),
                rs.getString("status"),
                rs.getString("severity"),
                instant(rs, "submitted_at")
        ), patientId);
    }

    public void insertConditionDeclarationIfAbsent(UUID patientId, UUID conditionId, String description) {
        boolean exists;
        if (conditionId != null) {
            exists = Boolean.TRUE.equals(jdbc.queryForObject("""
                    SELECT EXISTS(
                        SELECT 1 FROM nutrition.health_declaration
                        WHERE patient_id = ? AND kind = 'CONDITION' AND condition_id = ?
                          AND status IN ('PENDING', 'NEEDS_INFORMATION', 'CONFIRMED')
                    )
                    """, Boolean.class, patientId, conditionId));
        } else {
            exists = Boolean.TRUE.equals(jdbc.queryForObject("""
                    SELECT EXISTS(
                        SELECT 1 FROM nutrition.health_declaration
                        WHERE patient_id = ? AND kind = 'CONDITION' AND condition_id IS NULL
                          AND patient_description = ?
                          AND status IN ('PENDING', 'NEEDS_INFORMATION', 'CONFIRMED')
                    )
                    """, Boolean.class, patientId, description));
        }
        if (!exists) {
            jdbc.update("""
                    INSERT INTO nutrition.health_declaration
                        (patient_id, kind, condition_id, allergen_id, patient_description, status, severity)
                    VALUES (?, 'CONDITION', ?, NULL, ?, 'PENDING', NULL)
                    """, patientId, conditionId, description);
        }
    }

    public void insertAllergyDeclarationIfAbsent(UUID patientId, UUID allergenId, String description) {
        boolean exists;
        if (allergenId != null) {
            exists = Boolean.TRUE.equals(jdbc.queryForObject("""
                    SELECT EXISTS(
                        SELECT 1 FROM nutrition.health_declaration
                        WHERE patient_id = ? AND kind = 'ALLERGY' AND allergen_id = ?
                          AND status IN ('PENDING', 'NEEDS_INFORMATION', 'CONFIRMED')
                    )
                    """, Boolean.class, patientId, allergenId));
        } else {
            exists = Boolean.TRUE.equals(jdbc.queryForObject("""
                    SELECT EXISTS(
                        SELECT 1 FROM nutrition.health_declaration
                        WHERE patient_id = ? AND kind = 'ALLERGY' AND allergen_id IS NULL
                          AND patient_description = ?
                          AND status IN ('PENDING', 'NEEDS_INFORMATION', 'CONFIRMED')
                    )
                    """, Boolean.class, patientId, description));
        }
        if (!exists) {
            jdbc.update("""
                    INSERT INTO nutrition.health_declaration
                        (patient_id, kind, condition_id, allergen_id, patient_description, status, severity)
                    VALUES (?, 'ALLERGY', NULL, ?, ?, 'PENDING', 'UNKNOWN')
                    """, patientId, allergenId, description);
        }
    }

    private PatientProfileDtos.ProfileResponse mapProfile(ResultSet rs, int row) throws SQLException {
        Long patientCode = rs.getObject("patient_code", Long.class);
        Instant emailVerifiedAt = instant(rs, "email_verified_at");
        Instant phoneVerifiedAt = instant(rs, "phone_verified_at");
        Date dob = rs.getDate("date_of_birth");
        Date joinedOn = rs.getDate("joined_on");
        return new PatientProfileDtos.ProfileResponse(
                rs.getObject("user_id", UUID.class),
                rs.getObject("patient_id", UUID.class),
                patientCode,
                formatPatientCode(patientCode),
                joinedOn == null ? null : joinedOn.toLocalDate(),
                rs.getString("full_name"),
                rs.getString("email"),
                rs.getString("phone"),
                emailVerifiedAt != null,
                emailVerifiedAt,
                phoneVerifiedAt != null,
                phoneVerifiedAt,
                rs.getBoolean("full_portal") ? "FULL" : "LIMITED",
                dob == null ? null : dob.toLocalDate(),
                rs.getString("sex"),
                rs.getString("address"),
                rs.getBigDecimal("baseline_height_cm"),
                rs.getBigDecimal("baseline_weight_kg"),
                rs.getBigDecimal("baseline_bmi"),
                rs.getString("activity_level"),
                rs.getString("goals"),
                rs.getString("medical_history")
        );
    }

    private static Instant instant(ResultSet rs, String column) throws SQLException {
        Timestamp value = rs.getTimestamp(column);
        return value == null ? null : value.toInstant();
    }

    static String formatPatientCode(Long patientCode) {
        return patientCode == null ? null : String.format("BN-%06d", patientCode);
    }
}
