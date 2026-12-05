package com.nhom12.nutrition.alert;

import com.nhom12.nutrition.auth.SecurityContextHelper;
import com.nhom12.nutrition.healthmetric.VitalKind;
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
public class AlertController {

    private final AlertService service;

    public AlertController(AlertService service) {
        this.service = service;
    }

    @GetMapping("/head-doctor/thresholds")
    @PreAuthorize("hasRole('HEAD_DOCTOR')")
    public List<AlertDtos.ThresholdRuleView> listThresholds(
            @RequestParam(required = false) VitalKind kind,
            @RequestParam(required = false) String status) {
        return service.listThresholdRules(SecurityContextHelper.requireCurrentUser(), kind, status);
    }

    @PostMapping("/head-doctor/thresholds")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('HEAD_DOCTOR')")
    public AlertDtos.ThresholdRuleView createThreshold(
            @Valid @RequestBody AlertDtos.CreateThresholdRuleRequest request) {
        return service.createThresholdRule(SecurityContextHelper.requireCurrentUser(), request);
    }

    @PostMapping("/head-doctor/thresholds/{id}/retire")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('HEAD_DOCTOR')")
    public void retireThreshold(@PathVariable UUID id) {
        service.retireThresholdRule(SecurityContextHelper.requireCurrentUser(), id);
    }

    @GetMapping("/alerts")
    @PreAuthorize("hasAnyRole('PATIENT', 'DOCTOR', 'HEAD_DOCTOR')")
    public List<AlertDtos.AlertView> listAlerts(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String type) {
        return service.listAlerts(SecurityContextHelper.requireCurrentUser(), status, type);
    }

    @GetMapping("/alerts/summary")
    @PreAuthorize("hasAnyRole('DOCTOR', 'HEAD_DOCTOR')")
    public AlertDtos.AlertSummaryView alertSummary() {
        return service.getAlertSummary(SecurityContextHelper.requireCurrentUser());
    }

    @PostMapping("/alerts/{id}/acknowledge")
    @PreAuthorize("hasAnyRole('DOCTOR', 'HEAD_DOCTOR')")
    public AlertDtos.AlertView acknowledge(@PathVariable UUID id) {
        return service.acknowledgeAlert(SecurityContextHelper.requireCurrentUser(), id);
    }

    @PostMapping("/alerts/{id}/resolve")
    @PreAuthorize("hasAnyRole('DOCTOR', 'HEAD_DOCTOR')")
    public AlertDtos.AlertView resolve(
            @PathVariable UUID id,
            @Valid @RequestBody AlertDtos.ResolveAlertRequest request) {
        return service.resolveAlert(SecurityContextHelper.requireCurrentUser(), id, request);
    }
}
