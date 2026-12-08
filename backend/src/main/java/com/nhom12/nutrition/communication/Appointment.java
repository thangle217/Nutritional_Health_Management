package com.nhom12.nutrition.communication;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "appointment", schema = "nutrition")
public class Appointment {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", nullable = false, updatable = false)
    private UUID id;

    @Column(name = "patient_id", nullable = false)
    private UUID patientId;

    @Column(name = "assignment_id")
    private UUID assignmentId;

    @Column(name = "requested_by", nullable = false)
    private UUID requestedBy;

    @Enumerated(EnumType.STRING)
    @Column(name = "request_type", nullable = false)
    private AppointmentRequestType requestType;

    @Column(name = "preferred_start")
    private Instant preferredStart;

    @Column(name = "preferred_end")
    private Instant preferredEnd;

    @Column(name = "patient_reason")
    private String patientReason;

    @Column(name = "confirmed_start")
    private Instant confirmedStart;

    @Column(name = "confirmed_end")
    private Instant confirmedEnd;

    @Column(name = "confirmed_by")
    private UUID confirmedBy;

    @Column(name = "confirmed_doctor_id")
    private UUID confirmedDoctorId;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false)
    private AppointmentStatus status = AppointmentStatus.REQUESTED;

    @Column(name = "response")
    private String response;

    @Column(name = "created_at", nullable = false, insertable = false, updatable = false)
    private Instant createdAt;

    protected Appointment() {
    }

    public static Appointment requested(
            UUID patientId,
            UUID assignmentId,
            UUID requestedBy,
            AppointmentRequestType requestType,
            Instant preferredStart,
            Instant preferredEnd,
            String patientReason
    ) {
        Appointment appt = new Appointment();
        appt.patientId = patientId;
        appt.assignmentId = assignmentId;
        appt.requestedBy = requestedBy;
        appt.requestType = requestType;
        appt.preferredStart = preferredStart;
        appt.preferredEnd = preferredEnd;
        appt.patientReason = patientReason;
        appt.status = AppointmentStatus.REQUESTED;
        return appt;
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

    public UUID getRequestedBy() {
        return requestedBy;
    }

    public AppointmentRequestType getRequestType() {
        return requestType;
    }

    public Instant getPreferredStart() {
        return preferredStart;
    }

    public Instant getPreferredEnd() {
        return preferredEnd;
    }

    public String getPatientReason() {
        return patientReason;
    }

    public Instant getConfirmedStart() {
        return confirmedStart;
    }

    public void setConfirmedStart(Instant confirmedStart) {
        this.confirmedStart = confirmedStart;
    }

    public Instant getConfirmedEnd() {
        return confirmedEnd;
    }

    public void setConfirmedEnd(Instant confirmedEnd) {
        this.confirmedEnd = confirmedEnd;
    }

    public UUID getConfirmedBy() {
        return confirmedBy;
    }

    public void setConfirmedBy(UUID confirmedBy) {
        this.confirmedBy = confirmedBy;
    }

    public UUID getConfirmedDoctorId() {
        return confirmedDoctorId;
    }

    public void setConfirmedDoctorId(UUID confirmedDoctorId) {
        this.confirmedDoctorId = confirmedDoctorId;
    }

    public AppointmentStatus getStatus() {
        return status;
    }

    public void setStatus(AppointmentStatus status) {
        this.status = status;
    }

    public String getResponse() {
        return response;
    }

    public void setResponse(String response) {
        this.response = response;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
