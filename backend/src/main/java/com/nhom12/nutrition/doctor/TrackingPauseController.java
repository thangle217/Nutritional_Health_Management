package com.nhom12.nutrition.doctor;

import com.nhom12.nutrition.auth.Role;
import com.nhom12.nutrition.doctor.dto.CreateTrackingPauseRequest;
import com.nhom12.nutrition.doctor.dto.TrackingPauseDecisionRequest;
import com.nhom12.nutrition.doctor.dto.TrackingPauseResponse;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/tracking-pauses")
public class TrackingPauseController {

    private final TrackingPauseService trackingPauseService;
    private final CurrentActorProvider currentActorProvider;

    public TrackingPauseController(
            TrackingPauseService trackingPauseService,
            CurrentActorProvider currentActorProvider
    ) {
        this.trackingPauseService = trackingPauseService;
        this.currentActorProvider = currentActorProvider;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('PATIENT', 'DOCTOR', 'HEAD_DOCTOR')")
    public Object listPauses(
            @RequestParam(required = false) TrackingPauseStatus status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        CurrentActor actor = currentActorProvider.requireRole(Role.PATIENT, Role.DOCTOR, Role.HEAD_DOCTOR);
        if (actor.role() == Role.PATIENT) {
            return trackingPauseService.listMyPauses(actor.userId());
        }
        if (actor.role() == Role.DOCTOR) {
            return trackingPauseService.listDoctorPauses(actor.userId(), status);
        }
        return trackingPauseService.listAllPausesForHeadDoctor(status, page, size);
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('PATIENT', 'DOCTOR', 'HEAD_DOCTOR')")
    public ResponseEntity<TrackingPauseResponse> createPause(
            @Valid @RequestBody CreateTrackingPauseRequest request
    ) {
        CurrentActor actor = currentActorProvider.requireRole(Role.PATIENT, Role.DOCTOR, Role.HEAD_DOCTOR);
        TrackingPauseResponse created = trackingPauseService.createPause(actor, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PostMapping("/{id}/withdraw")
    @PreAuthorize("hasRole('PATIENT')")
    public TrackingPauseResponse withdrawPause(@PathVariable UUID id) {
        CurrentActor actor = currentActorProvider.requireRole(Role.PATIENT);
        return trackingPauseService.withdrawPause(id, actor.userId());
    }

    @PostMapping("/{id}/decision")
    @PreAuthorize("hasAnyRole('DOCTOR', 'HEAD_DOCTOR')")
    public TrackingPauseResponse decidePause(
            @PathVariable UUID id,
            @Valid @RequestBody TrackingPauseDecisionRequest request
    ) {
        CurrentActor actor = currentActorProvider.requireRole(Role.DOCTOR, Role.HEAD_DOCTOR);
        return trackingPauseService.decidePause(id, actor, request);
    }
}
