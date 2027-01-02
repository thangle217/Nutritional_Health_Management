package com.nhom12.nutrition.doctor;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "tracking_pause", schema = "nutrition")
public class TrackingPause {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", nullable = false, updatable = false)
    private UUID id;

    @Column(name = "patient_id", nullable = false)
    private UUID patientId;

    @Column(name = "assignment_id", nullable = false)
    private UUID assignmentId;

    @Column(name = "start_date", nullable = false)
    private LocalDate startDate;

    @Column(name = "end_date", nullable = false)
    private LocalDate endDate;

    @Column(name = "reason", nullable = false)
    private String reason;

    @Column(name = "requested_by", nullable = false)
    private UUID requestedBy;

    @Column(name = "requested_at", nullable = false, insertable = false, updatable = false)
    private Instant requestedAt;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false)
    private TrackingPauseStatus status = TrackingPauseStatus.PENDING;

    @Column(name = "reviewed_by")
    private UUID reviewedBy;

    @Column(name = "reviewed_at")
    private Instant reviewedAt;

    @Column(name = "review_note")
    private String reviewNote;

    protected TrackingPause() {
    }

    public static TrackingPause requested(
            UUID patientId,
            UUID assignmentId,
            LocalDate startDate,
            LocalDate endDate,
            String reason,
            UUID requestedBy
    ) {
        TrackingPause pause = new TrackingPause();
        pause.patientId = patientId;
        pause.assignmentId = assignmentId;
        pause.startDate = startDate;
        pause.endDate = endDate;
        pause.reason = reason;
        pause.requestedBy = requestedBy;
        pause.status = TrackingPauseStatus.PENDING;
        return pause;
    }

    public static TrackingPause emergencyApproved(
            UUID patientId,
            UUID assignmentId,
            LocalDate startDate,
            LocalDate endDate,
            String reason,
            UUID clinicianId,
            Instant reviewedAt
    ) {
        TrackingPause pause = new TrackingPause();
        pause.patientId = patientId;
        pause.assignmentId = assignmentId;
        pause.startDate = startDate;
        pause.endDate = endDate;
        pause.reason = reason;
        pause.requestedBy = clinicianId;
        pause.status = TrackingPauseStatus.APPROVED;
        pause.reviewedBy = clinicianId;
        pause.reviewedAt = reviewedAt;
        pause.reviewNote = reason;
        return pause;
    }

    public UUID getId() {
        return id;
    }

    public UUID getPatientId() {
        return patientId;
    }

    public UUID getAssignmentId() {
        return assignmentId;
    }

    public LocalDate getStartDate() {
        return startDate;
    }

    public LocalDate getEndDate() {
        return endDate;
    }

    public void setEndDate(LocalDate endDate) {
        this.endDate = endDate;
    }

    public String getReason() {
        return reason;
    }

    public UUID getRequestedBy() {
        return requestedBy;
    }

    public Instant getRequestedAt() {
        return requestedAt;
    }

    public TrackingPauseStatus getStatus() {
        return status;
    }

    public void setStatus(TrackingPauseStatus status) {
        this.status = status;
    }

    public UUID getReviewedBy() {
        return reviewedBy;
    }

    public void setReviewedBy(UUID reviewedBy) {
        this.reviewedBy = reviewedBy;
    }

    public Instant getReviewedAt() {
        return reviewedAt;
    }

    public void setReviewedAt(Instant reviewedAt) {
        this.reviewedAt = reviewedAt;
    }

    public String getReviewNote() {
        return reviewNote;
    }

    public void setReviewNote(String reviewNote) {
        this.reviewNote = reviewNote;
    }
}
