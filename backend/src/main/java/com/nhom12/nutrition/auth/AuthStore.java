package com.nhom12.nutrition.auth;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

@Repository
public class AuthStore {

    private static final String USER_COLUMNS = """
            id, role, full_name, email, phone, status, password_hash, failed_login_count, locked_until,
            email_verified_at IS NOT NULL AS email_verified, phone_verified_at IS NOT NULL AS phone_verified
            """;
    private final JdbcTemplate jdbc;

    public AuthStore(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    Optional<Account> lockByEmail(String email) {
        return one("SELECT " + USER_COLUMNS + " FROM nutrition.app_user WHERE lower(email) = ? FOR UPDATE",
                this::account, email);
    }

    Optional<Account> lockById(UUID id) {
        return one("SELECT " + USER_COLUMNS + " FROM nutrition.app_user WHERE id = ? FOR UPDATE",
                this::account, id);
    }

    Account register(UUID id, String name, String email, String phone, String password) {
        jdbc.update("""
                INSERT INTO nutrition.app_user (id, role, full_name, email, phone, password_hash)
                VALUES (?, 'PATIENT', ?, ?, ?, ?)
                """, id, name, email, phone, password);
        jdbc.update("INSERT INTO nutrition.patient (id) VALUES (?)", id);
        return lockById(id).orElseThrow();
    }

    void recordLoginFailure(UUID id, int failures, Instant lockedUntil) {
        jdbc.update("UPDATE nutrition.app_user SET failed_login_count = ?, locked_until = ? WHERE id = ?",
                failures, lockedUntil == null ? null : Timestamp.from(lockedUntil), id);
    }

    void recordLoginSuccess(UUID id, Instant now) {
        jdbc.update("""
                UPDATE nutrition.app_user SET failed_login_count = 0, locked_until = NULL, last_login_at = ?
                WHERE id = ?
                """, Timestamp.from(now), id);
    }

    void setPassword(UUID id, String digest) {
        jdbc.update("""
                UPDATE nutrition.app_user SET password_hash = ?, failed_login_count = 0, locked_until = NULL
                WHERE id = ?
                """, digest, id);
        jdbc.update("UPDATE nutrition.auth_session SET revoked_at = greatest(clock_timestamp(), issued_at) "
                + "WHERE user_id = ? AND revoked_at IS NULL", id);
    }

    void insertSession(UUID id, UUID user, String digest, Instant now, UUID from) {
        jdbc.update("""
                INSERT INTO nutrition.auth_session (id, user_id, refresh_token_digest, issued_at, expires_at, rotated_from)
                VALUES (?, ?, ?, ?, ?, ?)
                """, id, user, digest, Timestamp.from(now), Timestamp.from(now.plusSeconds(AuthTokens.REFRESH_SECONDS)), from);
    }

    Optional<Session> session(String digest, boolean lock) {
        return one("""
                SELECT id, user_id, expires_at, revoked_at FROM nutrition.auth_session WHERE refresh_token_digest = ?
                """ + (lock ? " FOR UPDATE" : ""), (rs, row) -> new Session(rs.getObject("id", UUID.class),
                rs.getObject("user_id", UUID.class), instant(rs, "expires_at"), instant(rs, "revoked_at")), digest);
    }

    void revoke(UUID id, Instant now) {
        jdbc.update("UPDATE nutrition.auth_session SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL",
                Timestamp.from(now), id);
    }

    Optional<CurrentUser> activePrincipal(AuthTokens.Claims claims) {
        return one("""
                SELECT u.id, u.role, p.id AS patient_id, c.id AS clinician_id
                FROM nutrition.auth_session s JOIN nutrition.app_user u ON u.id = s.user_id
                LEFT JOIN nutrition.patient p ON p.id = u.id
                LEFT JOIN nutrition.clinician c ON c.id = u.id
                WHERE s.id = ? AND u.id = ? AND s.revoked_at IS NULL AND s.expires_at > now() AND u.status = 'ACTIVE'
                """, (rs, row) -> new CurrentUser(rs.getObject("id", UUID.class), Role.valueOf(rs.getString("role")),
                rs.getObject("patient_id", UUID.class), rs.getObject("clinician_id", UUID.class)),
                claims.sessionId(), claims.userId());
    }

    AuthDtos.User user(Account account, UUID sessionId) {
        CurrentUser principal = activePrincipal(new AuthTokens.Claims(account.id(), sessionId)).orElseThrow();
        String portal = null;
        if (principal.patientId() != null) {
            boolean full = Boolean.TRUE.equals(jdbc.queryForObject("""
                    SELECT EXISTS(SELECT 1 FROM nutrition.assignment
                                  WHERE patient_id = ? AND ended_at IS NULL AND status IN ('TRACKING', 'PAUSED'))
                    """, Boolean.class, principal.patientId()));
            portal = full ? "FULL" : "LIMITED";
        }
        return new AuthDtos.User(principal.userId(), principal.role(), principal.patientId(), principal.clinicianId(),
                account.fullName(), account.email(), account.phoneVerified(), portal);
    }

    Optional<Challenge> challenge(UUID user, String channel, String destination, String purpose) {
        return one("""
                SELECT id, token_digest, created_at, expires_at, consumed_at, attempts
                FROM nutrition.contact_verification
                WHERE user_id = ? AND channel = ? AND destination = ? AND token_digest LIKE ?
                ORDER BY created_at DESC, id DESC LIMIT 1 FOR UPDATE
                """, (rs, row) -> new Challenge(rs.getObject("id", UUID.class), rs.getString("token_digest"),
                instant(rs, "created_at"), instant(rs, "expires_at"), instant(rs, "consumed_at"), rs.getInt("attempts")),
                user, channel, destination, purpose + ":%");
    }

    void insertChallenge(UUID id, UUID user, String channel, String destination, String digest, Instant now) {
        jdbc.update("""
                INSERT INTO nutrition.contact_verification (id, user_id, channel, destination, token_digest, created_at, expires_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """, id, user, channel, destination, digest, Timestamp.from(now), Timestamp.from(now.plusSeconds(600)));
    }

    void failedChallenge(UUID id) {
        jdbc.update("UPDATE nutrition.contact_verification SET attempts = attempts + 1 WHERE id = ?", id);
    }

    void consumeChallenge(UUID id) {
        jdbc.update("UPDATE nutrition.contact_verification SET consumed_at = now() WHERE id = ?", id);
    }

    void verifyEmail(UUID user) {
        jdbc.update("""
                UPDATE nutrition.app_user SET email_verified_at = now(), status = 'ACTIVE'
                WHERE id = ? AND role = 'PATIENT' AND status = 'PENDING_APPROVAL'
                """, user);
    }

    void verifyPhone(UUID user) {
        jdbc.update("UPDATE nutrition.app_user SET phone_verified_at = now() WHERE id = ?", user);
    }

    private Account account(ResultSet rs, int row) throws SQLException {
        return new Account(rs.getObject("id", UUID.class), Role.valueOf(rs.getString("role")),
                rs.getString("full_name"), rs.getString("email"), rs.getString("phone"),
                UserStatus.valueOf(rs.getString("status")), rs.getString("password_hash"),
                rs.getInt("failed_login_count"), instant(rs, "locked_until"),
                rs.getBoolean("email_verified"), rs.getBoolean("phone_verified"));
    }

    private static Instant instant(ResultSet rs, String column) throws SQLException {
        Timestamp value = rs.getTimestamp(column);
        return value == null ? null : value.toInstant();
    }

    private <T> Optional<T> one(String sql, RowMapper<T> mapper, Object... values) {
        return jdbc.query(sql, mapper, values).stream().findFirst();
    }

    record Account(UUID id, Role role, String fullName, String email, String phone, UserStatus status,
                   String passwordHash, int failures, Instant lockedUntil, boolean emailVerified, boolean phoneVerified) {
    }

    record Session(UUID id, UUID userId, Instant expiresAt, Instant revokedAt) {
    }

    record Challenge(UUID id, String digest, Instant createdAt, Instant expiresAt, Instant consumedAt, int attempts) {
    }
}
