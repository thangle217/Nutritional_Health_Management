package com.nhom12.nutrition.intake;

import com.nhom12.nutrition.auth.Role;
import com.nhom12.nutrition.doctor.CurrentActor;
import com.nhom12.nutrition.doctor.CurrentActorProvider;
import com.nhom12.nutrition.intake.dto.AttachmentResponse;
import com.nhom12.nutrition.intake.dto.CreateIntakeRequest;
import com.nhom12.nutrition.intake.dto.DoctorOptionResponse;
import com.nhom12.nutrition.intake.dto.IntakeResponse;
import com.nhom12.nutrition.intake.dto.UpdateIntakeRequest;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/intake-requests")
@PreAuthorize("hasRole('PATIENT')")
public class PatientIntakeController {

    private final IntakeService intakeService;
    private final CurrentActorProvider currentActorProvider;

    public PatientIntakeController(
            IntakeService intakeService,
            CurrentActorProvider currentActorProvider
    ) {
        this.intakeService = intakeService;
        this.currentActorProvider = currentActorProvider;
    }

    @GetMapping("/doctors")
    public List<DoctorOptionResponse> listAvailableDoctors() {
        currentActorProvider.requireRole(Role.PATIENT);
        return intakeService.listDoctorOptions();
    }

    @GetMapping
    public List<IntakeResponse> listMyIntakes() {
        CurrentActor actor = currentActorProvider.requireRole(Role.PATIENT);
        return intakeService.listMyIntakes(actor.userId());
    }

    @GetMapping("/{id}")
    public IntakeResponse getMyIntake(@PathVariable UUID id) {
        CurrentActor actor = currentActorProvider.requireRole(Role.PATIENT);
        return intakeService.getMyIntake(id, actor.userId());
    }

    @PostMapping
    public ResponseEntity<IntakeResponse> createIntake(@Valid @RequestBody CreateIntakeRequest request) {
        CurrentActor actor = currentActorProvider.requireRole(Role.PATIENT);
        IntakeResponse response = intakeService.createIntake(actor.userId(), request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PutMapping("/{id}")
    public IntakeResponse updateIntake(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateIntakeRequest request
    ) {
        CurrentActor actor = currentActorProvider.requireRole(Role.PATIENT);
        return intakeService.updateIntake(id, actor.userId(), request);
    }

    @PostMapping("/{id}/submit")
    public IntakeResponse submitIntake(@PathVariable UUID id) {
        CurrentActor actor = currentActorProvider.requireRole(Role.PATIENT);
        return intakeService.submitIntake(id, actor.userId());
    }

    @PostMapping("/{id}/withdraw")
    public IntakeResponse withdrawIntake(@PathVariable UUID id) {
        CurrentActor actor = currentActorProvider.requireRole(Role.PATIENT);
        return intakeService.withdrawIntake(id, actor.userId());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteDraftIntake(@PathVariable UUID id) {
        CurrentActor actor = currentActorProvider.requireRole(Role.PATIENT);
        intakeService.deleteDraftIntake(id, actor.userId());
    }

    @PostMapping(value = "/{id}/attachments", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<AttachmentResponse> uploadAttachment(
            @PathVariable UUID id,
            @RequestParam("file") MultipartFile file
    ) {
        CurrentActor actor = currentActorProvider.requireRole(Role.PATIENT);
        AttachmentResponse response = intakeService.uploadAttachment(id, actor.userId(), file);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }
}
