package com.nhom12.nutrition.communication;

import com.nhom12.nutrition.auth.Role;
import com.nhom12.nutrition.communication.dto.AppointmentResponse;
import com.nhom12.nutrition.doctor.CurrentActor;
import com.nhom12.nutrition.doctor.CurrentActorProvider;
import java.util.List;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/doctors/me/appointments")
@PreAuthorize("hasAnyRole('DOCTOR', 'HEAD_DOCTOR')")
public class DoctorAppointmentController {

    private final AppointmentService appointmentService;
    private final CurrentActorProvider currentActorProvider;

    public DoctorAppointmentController(
            AppointmentService appointmentService,
            CurrentActorProvider currentActorProvider
    ) {
        this.appointmentService = appointmentService;
        this.currentActorProvider = currentActorProvider;
    }

    @GetMapping
    public List<AppointmentResponse> listMyAppointments() {
        CurrentActor actor = currentActorProvider.requireRole(Role.DOCTOR, Role.HEAD_DOCTOR);
        return appointmentService.listForDoctor(actor.userId());
    }
}
