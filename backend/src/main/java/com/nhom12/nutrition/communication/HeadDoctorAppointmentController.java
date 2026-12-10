package com.nhom12.nutrition.communication;

import com.nhom12.nutrition.auth.Role;
import com.nhom12.nutrition.communication.dto.AppointmentResponse;
import com.nhom12.nutrition.communication.dto.ManageAppointmentRequest;
import com.nhom12.nutrition.doctor.CurrentActor;
import com.nhom12.nutrition.doctor.CurrentActorProvider;
import com.nhom12.nutrition.doctor.dto.PageResponse;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/head-doctor/appointments")
@PreAuthorize("hasRole('HEAD_DOCTOR')")
public class HeadDoctorAppointmentController {

    private final AppointmentService appointmentService;
    private final CurrentActorProvider currentActorProvider;

    public HeadDoctorAppointmentController(
            AppointmentService appointmentService,
            CurrentActorProvider currentActorProvider
    ) {
        this.appointmentService = appointmentService;
        this.currentActorProvider = currentActorProvider;
    }

    @GetMapping
    public PageResponse<AppointmentResponse> listAppointments(
            @RequestParam(required = false) AppointmentStatus status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        currentActorProvider.requireRole(Role.HEAD_DOCTOR);
        return appointmentService.listForHeadDoctor(status, page, size);
    }

    @PostMapping("/{id}/manage")
    public AppointmentResponse manageAppointment(
            @PathVariable UUID id,
            @Valid @RequestBody ManageAppointmentRequest request
    ) {
        CurrentActor actor = currentActorProvider.requireRole(Role.HEAD_DOCTOR);
        return appointmentService.manageAppointment(id, actor.userId(), request);
    }
}
