package com.nhom12.nutrition.doctor;

import com.nhom12.nutrition.auth.Role;
import com.nhom12.nutrition.doctor.dto.AssignmentResponse;
import com.nhom12.nutrition.doctor.dto.DoctorDashboardResponse;
import com.nhom12.nutrition.doctor.dto.DoctorPatientSummaryResponse;
import com.nhom12.nutrition.doctor.dto.PageResponse;
import com.nhom12.nutrition.doctor.dto.ResumeAssignmentRequest;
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
@RequestMapping("/api/v1/doctors/me")
@PreAuthorize("hasAnyRole('DOCTOR', 'HEAD_DOCTOR')")
public class DoctorDashboardController {

    private final AssignmentService assignmentService;
    private final CurrentActorProvider currentActorProvider;

    public DoctorDashboardController(
            AssignmentService assignmentService,
            CurrentActorProvider currentActorProvider
    ) {
        this.assignmentService = assignmentService;
        this.currentActorProvider = currentActorProvider;
    }

    @GetMapping("/patients")
    public PageResponse<DoctorPatientSummaryResponse> getMyPatients(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        CurrentActor actor = currentActorProvider.requireRole(Role.DOCTOR, Role.HEAD_DOCTOR);
        return assignmentService.getMyPatients(actor.userId(), page, size);
    }

    @GetMapping("/dashboard")
    public DoctorDashboardResponse getMyDashboard() {
        CurrentActor actor = currentActorProvider.requireRole(Role.DOCTOR, Role.HEAD_DOCTOR);
        return assignmentService.getMyDashboard(actor.userId());
    }

    @PostMapping("/assignments/{id}/resume")
    public AssignmentResponse resumeMyAssignment(
            @PathVariable UUID id,
            @RequestBody(required = false) ResumeAssignmentRequest request
    ) {
        CurrentActor actor = currentActorProvider.requireRole(Role.DOCTOR, Role.HEAD_DOCTOR);
        String reason = request != null ? request.reason() : null;
        return assignmentService.resumeAssignment(id, actor.userId(), actor.role(), reason);
    }
}
