package com.nhom12.nutrition.intake;

import com.nhom12.nutrition.auth.Role;
import com.nhom12.nutrition.doctor.CurrentActor;
import com.nhom12.nutrition.doctor.CurrentActorProvider;
import com.nhom12.nutrition.doctor.dto.PageResponse;
import com.nhom12.nutrition.intake.dto.IntakeResponse;
import com.nhom12.nutrition.intake.dto.ReviewIntakeRequest;
import com.nhom12.nutrition.patient.IntakeStatus;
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
@RequestMapping("/api/v1/head-doctor/intakes")
@PreAuthorize("hasRole('HEAD_DOCTOR')")
public class HeadDoctorIntakeController {

    private final IntakeService intakeService;
    private final CurrentActorProvider currentActorProvider;

    public HeadDoctorIntakeController(
            IntakeService intakeService,
            CurrentActorProvider currentActorProvider
    ) {
        this.intakeService = intakeService;
        this.currentActorProvider = currentActorProvider;
    }

    @GetMapping
    public PageResponse<IntakeResponse> listIntakes(
            @RequestParam(required = false) IntakeStatus status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        currentActorProvider.requireRole(Role.HEAD_DOCTOR);
        return intakeService.listIntakesForHeadDoctor(status, page, size);
    }

    @GetMapping("/{id}")
    public IntakeResponse getIntake(@PathVariable UUID id) {
        currentActorProvider.requireRole(Role.HEAD_DOCTOR);
        return intakeService.getIntakeForHeadDoctor(id);
    }

    @PostMapping("/{id}/review")
    public IntakeResponse reviewIntake(
            @PathVariable UUID id,
            @Valid @RequestBody ReviewIntakeRequest request
    ) {
        CurrentActor actor = currentActorProvider.requireRole(Role.HEAD_DOCTOR);
        return intakeService.reviewIntake(id, actor.userId(), request);
    }
}
