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
@Table(name = "tracking_event", schema = "nutrition")
public class TrackingEvent {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", nullable = false, updatable = false)
    private UUID id;

    @Column(name = "assignment_id", nullable = false)
    private UUID assignmentId;

    @Enumerated(EnumType.STRING)
    @Column(name = "event_type", nullable = false)
    private TrackingEventType eventType;

    @Column(name = "actor_id")
    private UUID actorId;

    @Column(name = "first_paused_date")
    private LocalDate firstPausedDate;

    @Column(name = "last_paused_date")
    private LocalDate lastPausedDate;

    @Column(name = "reason")
    private String reason;

    @Column(name = "happened_at", nullable = false, insertable = false, updatable = false)
    private Instant happenedAt;

    protected TrackingEvent() {
    }

    public static TrackingEvent of(
            UUID assignmentId,
            TrackingEventType eventType,
            UUID actorId,
            String reason
    ) {
        TrackingEvent event = new TrackingEvent();
        event.assignmentId = assignmentId;
        event.eventType = eventType;
        event.actorId = actorId;
        event.reason = reason;
        return event;
    }

    public static TrackingEvent forPause(
            UUID assignmentId,
            TrackingEventType eventType,
            UUID actorId,
            LocalDate firstPausedDate,
            LocalDate lastPausedDate,
            String reason
    ) {
        TrackingEvent event = of(assignmentId, eventType, actorId, reason);
        event.firstPausedDate = firstPausedDate;
        event.lastPausedDate = lastPausedDate;
        return event;
    }

    public UUID getId() {
        return id;
    }

    public UUID getAssignmentId() {
        return assignmentId;
    }

    public TrackingEventType getEventType() {
        return eventType;
    }

    public UUID getActorId() {
        return actorId;
    }

    public LocalDate getFirstPausedDate() {
        return firstPausedDate;
    }

    public LocalDate getLastPausedDate() {
        return lastPausedDate;
    }

    public String getReason() {
        return reason;
    }

    public Instant getHappenedAt() {
        return happenedAt;
    }
}
