package com.nhom12.nutrition.user;

import com.nhom12.nutrition.shared.VietnameseSearchUtil;
import com.nhom12.nutrition.auth.Role;
import com.nhom12.nutrition.auth.UserStatus;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class AdminUserStore {

    private static final String USER_SELECT = """
            SELECT u.id,
                   u.role,
                   u.full_name,
                   u.email,
                   u.phone,
                   u.status,
                   u.email_verified_at IS NOT NULL AS email_verified,
                   u.phone_verified_at IS NOT NULL AS phone_verified,
                   u.failed_login_count,
                   u.locked_until,
                   u.last_login_at,
                   u.created_at,
                   p.patient_code,
                   c.id AS clinician_id,
                   c.specialty,
                   c.qualifications,
                   c.experience,
                   c.academic_title,
                   c.work_contact,
                   COALESCE(load_agg.active_cases, 0) AS active_tracking_cases
            FROM nutrition.app_user u
            LEFT JOIN nutrition.patient p ON p.id = u.id
            LEFT JOIN nutrition.clinician c ON c.id = u.id
            LEFT JOIN (
                SELECT doctor_id, count(*) AS active_cases
                FROM nutrition.assignment
                WHERE ended_at IS NULL AND status = 'TRACKING'
                GROUP BY doctor_id
            ) load_agg ON load_agg.doctor_id = c.id
            """;

    private final JdbcTemplate jdbc;

    public AdminUserStore(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public List<AdminUserDtos.UserSummary> listUsers(String search, Role role, UserStatus status, int limit, int offset) {
        StringBuilder sql = new StringBuilder(USER_SELECT).append(" WHERE 1=1 ");
        List<Object> params = new ArrayList<>();
        appendFilters(sql, params, search, role, status);
        sql.append(" ORDER BY u.created_at DESC, u.id ASC LIMIT ? OFFSET ? ");
        params.add(limit);
        params.add(offset);
        return jdbc.query(sql.toString(), this::mapSummary, params.toArray());
    }

    public long countUsers(String search, Role role, UserStatus status) {
        StringBuilder sql = new StringBuilder("""
                SELECT count(*)
                FROM nutrition.app_user u
                LEFT JOIN nutrition.patient p ON p.id = u.id
                WHERE 1=1
                """);
        List<Object> params = new ArrayList<>();
        appendFilters(sql, params, search, role, status);
        Long total = jdbc.queryForObject(sql.toString(), Long.class, params.toArray());
        return total == null ? 0L : total;
    }

    public Optional<AdminUserDtos.UserSummary> findSummaryById(UUID id) {
        return jdbc.query(USER_SELECT + " WHERE u.id = ? ", this::mapSummary, id).stream().findFirst();
    }

    public Optional<LockedUser> lockUserById(UUID id) {
        return jdbc.query("""
                SELECT id, role, full_name, email, phone, status,
                       email_verified_at IS NOT NULL AS email_verified
                FROM nutrition.app_user
                WHERE id = ?
                FOR UPDATE
                """, (rs, row) -> new LockedUser(
                rs.getObject("id", UUID.class),
                Role.valueOf(rs.getString("role")),
                rs.getString("full_name"),
                rs.getString("email"),
                rs.getString("phone"),
                UserStatus.valueOf(rs.getString("status")),
                rs.getBoolean("email_verified")
        ), id).stream().findFirst();
    }

    public boolean existsByEmail(String normalizedEmail) {
        return Boolean.TRUE.equals(jdbc.queryForObject(
                "SELECT EXISTS(SELECT 1 FROM nutrition.app_user WHERE lower(email) = ?)",
                Boolean.class,
                normalizedEmail
        ));
    }

    public long countOtherActiveAdmins(UUID excludeUserId) {
        Long count = jdbc.queryForObject("""
                SELECT count(*)
                FROM nutrition.app_user
                WHERE role = 'ADMIN' AND status = 'ACTIVE' AND id <> ?
                """, Long.class, excludeUserId);
        return count == null ? 0L : count;
    }

    public int countActiveAssignmentsForClinician(UUID clinicianId) {
        Integer count = jdbc.queryForObject("""
                SELECT count(*)
                FROM nutrition.assignment
                WHERE doctor_id = ? AND ended_at IS NULL AND status IN ('TRACKING', 'PAUSED')
                """, Integer.class, clinicianId);
        return count == null ? 0 : count;
    }

    public void insertStaffUser(
            UUID id,
            Role role,
            String fullName,
            String email,
            String phone,
            String passwordHash,
            UserStatus status
    ) {
        jdbc.update("""
                INSERT INTO nutrition.app_user (
                    id, role, full_name, email, phone,
                    email_verified_at, phone_verified_at, password_hash, status
                )
                VALUES (?, ?, ?, ?, ?, now(), now(), ?, ?)
                """, id, role.name(), fullName, email, phone, passwordHash, status.name());
    }

    public void upsertClinician(
            UUID id,
            Role role,
            String specialty,
            String qualifications,
            String experience,
            String academicTitle,
            String workContact
    ) {
        jdbc.update("""
                INSERT INTO nutrition.clinician (
                    id, role, specialty, qualifications, experience, academic_title, work_contact
                )
                VALUES (?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT (id) DO UPDATE SET
                    role = EXCLUDED.role,
                    specialty = COALESCE(EXCLUDED.specialty, nutrition.clinician.specialty),
                    qualifications = COALESCE(EXCLUDED.qualifications, nutrition.clinician.qualifications),
                    experience = COALESCE(EXCLUDED.experience, nutrition.clinician.experience),
                    academic_title = COALESCE(EXCLUDED.academic_title, nutrition.clinician.academic_title),
                    work_contact = COALESCE(EXCLUDED.work_contact, nutrition.clinician.work_contact)
                """, id, role.name(), specialty, qualifications, experience, academicTitle, workContact);
    }

    public void deleteClinician(UUID id) {
        jdbc.update("DELETE FROM nutrition.clinician WHERE id = ?", id);
    }

    public void updateUserStatus(UUID id, UserStatus status, boolean resetLockout) {
        if (resetLockout) {
            jdbc.update("""
                    UPDATE nutrition.app_user
                    SET status = ?, failed_login_count = 0, locked_until = NULL
                    WHERE id = ?
                    """, status.name(), id);
        } else {
            jdbc.update("UPDATE nutrition.app_user SET status = ? WHERE id = ?", status.name(), id);
        }
    }

    public void updateUserRole(UUID id, Role role) {
        jdbc.update("UPDATE nutrition.app_user SET role = ? WHERE id = ?", role.name(), id);
    }

    public void updatePasswordHash(UUID id, String passwordHash) {
        jdbc.update("""
                UPDATE nutrition.app_user
                SET password_hash = ?, failed_login_count = 0, locked_until = NULL
                WHERE id = ?
                """, passwordHash, id);
    }

    public void revokeAllSessions(UUID userId) {
        jdbc.update("""
                UPDATE nutrition.auth_session
                SET revoked_at = greatest(clock_timestamp(), issued_at)
                WHERE user_id = ? AND revoked_at IS NULL
                """, userId);
    }

    public void insertAuditEvent(
            UUID actorId,
            String action,
            UUID targetUserId,
            UUID patientId,
            String reason,
            String sourceIp,
            String metadataJson
    ) {
        jdbc.update("""
                INSERT INTO nutrition.audit_event (
                    actor_id, action, object_type, object_id, patient_id, reason, source_ip, metadata
                )
                VALUES (?, ?, 'app_user', ?, ?, ?, CAST(? AS inet), CAST(? AS jsonb))
                """, actorId, action, targetUserId, patientId, reason, sourceIp, metadataJson);
    }

    public AdminUserDtos.AdminUserSummaryResponse summary() {
        return jdbc.queryForObject("""
                SELECT count(*) AS total_users,
                       count(*) FILTER (WHERE status = 'ACTIVE') AS active_users,
                       count(*) FILTER (WHERE status = 'PENDING_APPROVAL') AS pending_approval_users,
                       count(*) FILTER (WHERE status IN ('LOCKED', 'SUSPENDED')) AS locked_or_suspended_users,
                       count(*) FILTER (WHERE status = 'CLOSED') AS closed_users,
                       count(*) FILTER (WHERE role = 'ADMIN') AS admin_count,
                       count(*) FILTER (WHERE role = 'ADMIN' AND status = 'ACTIVE') AS active_admin_count,
                       count(*) FILTER (WHERE role = 'HEAD_DOCTOR') AS head_doctor_count,
                       count(*) FILTER (WHERE role = 'DOCTOR') AS doctor_count,
                       count(*) FILTER (WHERE role = 'PATIENT') AS patient_count,
                       (SELECT count(*) FROM nutrition.assignment
                        WHERE ended_at IS NULL AND status = 'TRACKING') AS active_tracking_assignments
                FROM nutrition.app_user
                """, (rs, row) -> new AdminUserDtos.AdminUserSummaryResponse(
                rs.getLong("total_users"),
                rs.getLong("active_users"),
                rs.getLong("pending_approval_users"),
                rs.getLong("locked_or_suspended_users"),
                rs.getLong("closed_users"),
                rs.getLong("admin_count"),
                rs.getLong("active_admin_count"),
                rs.getLong("head_doctor_count"),
                rs.getLong("doctor_count"),
                rs.getLong("patient_count"),
                rs.getLong("active_tracking_assignments")
        ));
    }

    private void appendFilters(StringBuilder sql, List<Object> params, String search, Role role, UserStatus status) {
        if (role != null) {
            sql.append(" AND u.role = ? ");
            params.add(role.name());
        }
        if (status != null) {
            sql.append(" AND u.status = ? ");
            params.add(status.name());
        }
        if (search != null && !search.isBlank()) {
            String pattern = "%" + VietnameseSearchUtil.normalize(search) + "%";
            sql.append("""
                     AND (
                        %s LIKE ?
                        OR lower(u.email) LIKE ?
                        OR lower(COALESCE(u.phone, '')) LIKE ?
                        OR (p.patient_code IS NOT NULL AND (
                            ('bn-' || lpad(p.patient_code::text, 6, '0')) LIKE ?
                            OR ('bn-' || p.patient_code::text) LIKE ?
                            OR p.patient_code::text LIKE ?
                        ))
                     )
                    """.formatted(VietnameseSearchUtil.sqlNormalized("u.full_name")));
            params.add(pattern);
            params.add(pattern);
            params.add(pattern);
            params.add(pattern);
            params.add(pattern);
            params.add(pattern);
        }
    }

    private AdminUserDtos.UserSummary mapSummary(ResultSet rs, int row) throws SQLException {
        long rawCode = rs.getLong("patient_code");
        Long patientCode = rs.wasNull() ? null : rawCode;
        String formattedCode = patientCode == null ? null : String.format("BN-%06d", patientCode);
        UUID clinicianId = rs.getObject("clinician_id", UUID.class);
        AdminUserDtos.ClinicianInfo clinician = clinicianId == null ? null : new AdminUserDtos.ClinicianInfo(
                rs.getString("specialty"),
                rs.getString("qualifications"),
                rs.getString("experience"),
                rs.getString("academic_title"),
                rs.getString("work_contact"),
                rs.getInt("active_tracking_cases")
        );
        return new AdminUserDtos.UserSummary(
                rs.getObject("id", UUID.class),
                Role.valueOf(rs.getString("role")),
                rs.getString("full_name"),
                rs.getString("email"),
                rs.getString("phone"),
                UserStatus.valueOf(rs.getString("status")),
                rs.getBoolean("email_verified"),
                rs.getBoolean("phone_verified"),
                rs.getInt("failed_login_count"),
                instant(rs, "locked_until"),
                instant(rs, "last_login_at"),
                instant(rs, "created_at"),
                patientCode,
                formattedCode,
                clinician
        );
    }

    private static Instant instant(ResultSet rs, String col) throws SQLException {
        Timestamp ts = rs.getTimestamp(col);
        return ts == null ? null : ts.toInstant();
    }

    public record LockedUser(
            UUID id,
            Role role,
            String fullName,
            String email,
            String phone,
            UserStatus status,
            boolean emailVerified
    ) {
    }
}
