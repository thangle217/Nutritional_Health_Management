package com.nhom12.nutrition.communication;

import com.nhom12.nutrition.auth.Role;
import com.nhom12.nutrition.communication.dto.AppointmentResponse;
import com.nhom12.nutrition.communication.dto.CreateAppointmentRequest;
import com.nhom12.nutrition.communication.dto.SpecialistDirectoryItemResponse;
import com.nhom12.nutrition.doctor.CurrentActor;
import com.nhom12.nutrition.doctor.CurrentActorProvider;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/appointments")
public class AppointmentController {

    private final AppointmentService appointmentService;
    private final CurrentActorProvider currentActorProvider;

    public AppointmentController(
            AppointmentService appointmentService,
            CurrentActorProvider currentActorProvider
    ) {
        this.appointmentService = appointmentService;
        this.currentActorProvider = currentActorProvider;
    }

    @GetMapping("/specialists")
    @PreAuthorize("hasAnyRole('PATIENT', 'DOCTOR', 'HEAD_DOCTOR')")
    public List<SpecialistDirectoryItemResponse> listSpecialists() {
        currentActorProvider.requireRole(Role.PATIENT, Role.DOCTOR, Role.HEAD_DOCTOR);
        return appointmentService.listSpecialists();
    }

    @GetMapping
    @PreAuthorize("hasRole('PATIENT')")
    public List<AppointmentResponse> listMyAppointments() {
        CurrentActor actor = currentActorProvider.requireRole(Role.PATIENT);
        return appointmentService.listMyAppointments(actor.userId());
    }

    @PostMapping
    @PreAuthorize("hasRole('PATIENT')")
    public ResponseEntity<AppointmentResponse> createAppointment(
            @Valid @RequestBody CreateAppointmentRequest request
    ) {
        CurrentActor actor = currentActorProvider.requireRole(Role.PATIENT);
        AppointmentResponse created = appointmentService.createAppointment(actor.userId(), request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PostMapping("/{id}/cancel")
    @PreAuthorize("hasRole('PATIENT')")
    public AppointmentResponse cancelMyAppointment(@PathVariable UUID id) {
        CurrentActor actor = currentActorProvider.requireRole(Role.PATIENT);
        return appointmentService.cancelMyAppointment(id, actor.userId());
    }

    @PostMapping("/{id}/accept-proposal")
    @PreAuthorize("hasRole('PATIENT')")
    public AppointmentResponse acceptProposedSlot(@PathVariable UUID id) {
        CurrentActor actor = currentActorProvider.requireRole(Role.PATIENT);
        return appointmentService.acceptProposedSlot(id, actor.userId());
    }
}
