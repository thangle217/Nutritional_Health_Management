package com.nhom12.nutrition.healthmetric;

import com.nhom12.nutrition.auth.SecurityContextHelper;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
public class HealthMetricController {

    private final HealthMetricService service;

    public HealthMetricController(HealthMetricService service) {
        this.service = service;
    }

    @GetMapping("/health-metrics")
    @PreAuthorize("hasAnyRole('PATIENT', 'DOCTOR', 'HEAD_DOCTOR')")
    public List<VitalDtos.VitalMeasurementView> list(
            @RequestParam(required = false) UUID patientId,
            @RequestParam(required = false) VitalKind kind,
            @RequestParam(defaultValue = "30") int limit) {
        return service.listMeasurements(SecurityContextHelper.requireCurrentUser(), patientId, kind, limit);
    }

    @PostMapping("/health-metrics")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('PATIENT')")
    public VitalDtos.VitalMeasurementView create(@Valid @RequestBody VitalDtos.CreateVitalRequest request) {
        return service.recordMeasurement(SecurityContextHelper.requireCurrentUser(), request);
    }

    @GetMapping("/patients/me/progress")
    @PreAuthorize("hasRole('PATIENT')")
    public VitalDtos.ProgressResponse myProgress(@RequestParam(defaultValue = "30") int days) {
        return service.getMyProgress(SecurityContextHelper.requireCurrentUser(), days);
    }

    @GetMapping("/patients/{patientId}/progress")
    @PreAuthorize("hasAnyRole('DOCTOR', 'HEAD_DOCTOR')")
    public VitalDtos.ProgressResponse patientProgress(
            @PathVariable UUID patientId,
            @RequestParam(defaultValue = "30") int days) {
        return service.getPatientProgress(SecurityContextHelper.requireCurrentUser(), patientId, days);
    }
}
