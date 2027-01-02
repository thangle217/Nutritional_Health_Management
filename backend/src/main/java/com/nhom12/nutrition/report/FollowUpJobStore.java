package com.nhom12.nutrition.report;

import java.sql.Date;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class FollowUpJobStore {

    private final JdbcTemplate jdbc;

    public FollowUpJobStore(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Long startOperationRun(String taskCode, String metadataJson) {
        return jdbc.queryForObject("""
                INSERT INTO nutrition.operation_run (task_code, status, metadata)
                VALUES (?, 'RUNNING', ?::jsonb)
                RETURNING id
                """, Long.class, taskCode, metadataJson);
    }

    public void finishOperationRun(Long runId, String status, Instant finishedAt, String metadataJson) {
        jdbc.update("""
                UPDATE nutrition.operation_run
                SET status = ?, finished_at = GREATEST(started_at, CAST(? AS timestamptz)), metadata = ?::jsonb
                WHERE id = ?
                """, status, Timestamp.from(finishedAt), metadataJson, runId);
    }

    public List<TrackingAssignment> findActiveTrackingAssignments() {
        return jdbc.query("""
                SELECT a.id, a.patient_id, a.doctor_id, a.started_at
                FROM nutrition.assignment a
                WHERE a.status = 'TRACKING' AND a.ended_at IS NULL
                """, (rs, row) -> new TrackingAssignment(
                rs.getObject("id", UUID.class),
                rs.getObject("patient_id", UUID.class),
                rs.getObject("doctor_id", UUID.class),
                rs.getTimestamp("started_at").toInstant()));
    }

    public boolean isDateApprovedPaused(UUID patientId, LocalDate date) {
        return Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS(
                    SELECT 1 FROM nutrition.tracking_pause
                    WHERE patient_id = ?
                      AND status = 'APPROVED'
                      AND start_date <= ?
                      AND end_date >= ?
                )
                """, Boolean.class, patientId, Date.valueOf(date), Date.valueOf(date)));
    }

    public DayComplianceStatus findDayCompliance(UUID patientId, LocalDate date) {
        List<String> journalStates = jdbc.query("""
                SELECT state FROM nutrition.daily_journal
                WHERE patient_id = ? AND journal_date = ?
                """, (rs, row) -> rs.getString("state"), patientId, Date.valueOf(date));
        boolean submitted = journalStates.stream().anyMatch("SUBMITTED"::equals);
        if (submitted) {
            return DayComplianceStatus.COMPLIANT;
        }
        Integer mealCount = jdbc.queryForObject("""
                SELECT count(*) FROM nutrition.journal_meal
                WHERE patient_id = ? AND journal_date = ?
                """, Integer.class, patientId, Date.valueOf(date));
        if (mealCount != null && mealCount >= 6) {
            return DayComplianceStatus.RECORDED_BUT_NOT_SENT;
        }
        if (mealCount != null && mealCount > 0) {
            return DayComplianceStatus.INCOMPLETE;
        }
        return DayComplianceStatus.NOT_STARTED;
    }

    public boolean insertFollowUpEventIfAbsent(UUID patientId, UUID assignmentId, UUID prescriptionId,
                                               LocalDate eventDate, String eventType, String dedupeKey,
                                               String state, String chatBody, List<UUID> notifyUserIds) {
        UUID eventId = UUID.randomUUID();
        int inserted = jdbc.update("""
                INSERT INTO nutrition.follow_up_event
                    (id, patient_id, assignment_id, prescription_id, event_date, event_type, dedupe_key, state)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT (dedupe_key) DO NOTHING
                """, eventId, patientId, assignmentId, prescriptionId, Date.valueOf(eventDate),
                eventType, dedupeKey, state);
        if (inserted == 0) {
            return false;
        }
        if (assignmentId != null && chatBody != null) {
            Optional<UUID> convId = jdbc.query(
                    "SELECT id FROM nutrition.conversation WHERE assignment_id = ?",
                    (rs, row) -> rs.getObject("id", UUID.class), assignmentId).stream().findFirst();
            convId.ifPresent(cid -> jdbc.update("""
                    INSERT INTO nutrition.message (id, conversation_id, body, follow_up_event_id)
                    VALUES (?, ?, ?, ?)
                    ON CONFLICT (follow_up_event_id) DO NOTHING
                    """, UUID.randomUUID(), cid, chatBody, eventId));
        }
        if (notifyUserIds != null) {
            for (UUID recipientId : notifyUserIds) {
                if (recipientId == null) continue;
                jdbc.update("""
                        INSERT INTO nutrition.notification
                            (id, recipient_id, channel, event_key, follow_up_event_id, status)
                        VALUES (?, ?, 'IN_APP', ?, ?, 'QUEUED')
                        ON CONFLICT (recipient_id, channel, event_key) DO NOTHING
                        """, UUID.randomUUID(), recipientId, dedupeKey, eventId);
            }
        }
        return true;
    }

    public void autoSuspendAssignment(UUID assignmentId, UUID patientId, String reason) {
        jdbc.update("""
                UPDATE nutrition.assignment
                SET status = 'AUTO_SUSPENDED', active_slot = NULL
                WHERE id = ? AND status = 'TRACKING' AND ended_at IS NULL
                """, assignmentId);
        jdbc.update("""
                INSERT INTO nutrition.tracking_event (id, assignment_id, event_type, reason)
                VALUES (?, ?, 'AUTO_SUSPENDED', ?)
                """, UUID.randomUUID(), assignmentId, reason);
    }

    public int expireOverduePrescriptions(LocalDate todayVn) {
        return jdbc.update("""
                UPDATE nutrition.prescription
                SET status = 'EXPIRED'
                WHERE status = 'ISSUED'
                  AND period_end < ?
                """, Date.valueOf(todayVn));
    }

    public List<ExpiringPrescription> findPrescriptionsExpiringOn(LocalDate endDate) {
        return jdbc.query("""
                SELECT p.id AS prescription_id, p.patient_id, a.id AS assignment_id, a.doctor_id, p.period_end
                FROM nutrition.prescription p
                LEFT JOIN nutrition.assignment a ON a.patient_id = p.patient_id AND a.ended_at IS NULL
                WHERE p.status = 'ISSUED' AND p.period_end = ?
                """, (rs, row) -> new ExpiringPrescription(
                rs.getObject("prescription_id", UUID.class),
                rs.getObject("patient_id", UUID.class),
                rs.getObject("assignment_id", UUID.class),
                rs.getObject("doctor_id", UUID.class),
                rs.getDate("period_end").toLocalDate()), Date.valueOf(endDate));
    }

    public Set<LocalDate> findApprovedPausedDatesInRange(UUID patientId, LocalDate from, LocalDate to) {
        List<PauseRange> ranges = jdbc.query("""
                SELECT start_date, end_date
                FROM nutrition.tracking_pause
                WHERE patient_id = ? AND status = 'APPROVED'
                  AND end_date >= ? AND start_date <= ?
                """, (rs, row) -> new PauseRange(
                rs.getDate("start_date").toLocalDate(),
                rs.getDate("end_date").toLocalDate()), patientId, Date.valueOf(from), Date.valueOf(to));
        return ranges.stream()
                .flatMap(r -> r.from().datesUntil(r.to().plusDays(1)))
                .filter(d -> !d.isBefore(from) && !d.isAfter(to))
                .collect(Collectors.toSet());
    }

    public enum DayComplianceStatus {
        COMPLIANT,
        NOT_STARTED,
        INCOMPLETE,
        RECORDED_BUT_NOT_SENT
    }

    public record TrackingAssignment(UUID id, UUID patientId, UUID doctorId, Instant startedAt) {
    }

    public record ExpiringPrescription(UUID prescriptionId, UUID patientId, UUID assignmentId, UUID doctorId, LocalDate endDate) {
    }

    private record PauseRange(LocalDate from, LocalDate to) {
    }
}
