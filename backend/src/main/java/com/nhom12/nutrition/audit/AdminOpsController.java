package com.nhom12.nutrition.audit;

import com.nhom12.nutrition.auth.SecurityContextHelper;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin")
@PreAuthorize("hasRole('ADMIN')")
public class AdminOpsController {

    private final AdminOpsService service;

    public AdminOpsController(AdminOpsService service) {
        this.service = service;
    }

    @GetMapping("/ops-summary")
    public AdminOpsDtos.AdminOpsSummaryView summary() {
        return service.getSummary(SecurityContextHelper.requireCurrentUser());
    }

    @GetMapping("/settings")
    public List<AdminOpsDtos.SystemSettingView> listSettings() {
        return service.listSettings(SecurityContextHelper.requireCurrentUser());
    }

    @GetMapping("/settings/{key}")
    public AdminOpsDtos.SystemSettingView getSetting(@PathVariable String key) {
        return service.getSetting(SecurityContextHelper.requireCurrentUser(), key);
    }

    @PutMapping("/settings/{key}")
    public AdminOpsDtos.SystemSettingView updateSetting(
            @PathVariable String key,
            @Valid @RequestBody AdminOpsDtos.UpdateSettingRequest request) {
        return service.updateSetting(SecurityContextHelper.requireCurrentUser(), key, request);
    }

    @GetMapping("/operations")
    public List<AdminOpsDtos.OperationRunView> listOperations(
            @RequestParam(required = false) String taskCode,
            @RequestParam(defaultValue = "50") int limit) {
        return service.listOperations(SecurityContextHelper.requireCurrentUser(), taskCode, limit);
    }

    @PostMapping("/operations")
    @ResponseStatus(HttpStatus.CREATED)
    public AdminOpsDtos.OperationRunView triggerOperation(
            @Valid @RequestBody AdminOpsDtos.TriggerOperationRequest request) {
        return service.triggerOperation(SecurityContextHelper.requireCurrentUser(), request);
    }

    @GetMapping("/audit-logs")
    public List<AdminOpsDtos.AuditLogView> listAuditLogs(
            @RequestParam(required = false) String action,
            @RequestParam(required = false) String objectType,
            @RequestParam(defaultValue = "false") boolean includeClinical,
            @RequestParam(required = false) String supportReason,
            @RequestParam(defaultValue = "50") int limit) {
        return service.listAuditLogs(SecurityContextHelper.requireCurrentUser(),
                action, objectType, includeClinical, supportReason, limit);
    }
}
