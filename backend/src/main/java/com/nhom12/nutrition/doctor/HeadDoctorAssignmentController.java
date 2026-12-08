package com.nhom12.nutrition.doctor;

import com.nhom12.nutrition.auth.Role;
import com.nhom12.nutrition.doctor.dto.ActiveAssignmentItemResponse;
import com.nhom12.nutrition.doctor.dto.AssignDoctorRequest;
import com.nhom12.nutrition.doctor.dto.AssignmentCandidateResponse;
import com.nhom12.nutrition.doctor.dto.AssignmentResponse;
import com.nhom12.nutrition.doctor.dto.DoctorLoadResponse;
import com.nhom12.nutrition.doctor.dto.ResumeAssignmentRequest;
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
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/head-doctor")
@PreAuthorize("hasRole('HEAD_DOCTOR')")
public class HeadDoctorAssignmentController {

    private final AssignmentService assignmentService;
    private final CurrentActorProvider currentActorProvider;

    public HeadDoctorAssignmentController(
            AssignmentService assignmentService,
            CurrentActorProvider currentActorProvider
    ) {
        this.assignmentService = assignmentService;
        this.currentActorProvider = currentActorProvider;
    }

    @GetMapping("/doctors-load")
    public List<DoctorLoadResponse> getDoctorsLoad() {
        currentActorProvider.requireRole(Role.HEAD_DOCTOR);
        return assignmentService.getDoctorsLoad();
    }

    @GetMapping("/assignment-candidates")
    public List<AssignmentCandidateResponse> getAssignmentCandidates() {
        currentActorProvider.requireRole(Role.HEAD_DOCTOR);
        return assignmentService.getAssignmentCandidates();
    }

    @GetMapping("/assignments")
    public List<ActiveAssignmentItemResponse> getActiveAssignments(
            @RequestParam(required = false) UUID doctorId
    ) {
        currentActorProvider.requireRole(Role.HEAD_DOCTOR);
        return assignmentService.getActiveAssignments(doctorId);
    }

    @PostMapping("/assignments")
    public ResponseEntity<AssignmentResponse> assignOrTransfer(@Valid @RequestBody AssignDoctorRequest request) {
        CurrentActor actor = currentActorProvider.requireRole(Role.HEAD_DOCTOR);
        AssignmentResponse response = assignmentService.assignOrTransfer(request, actor.userId());
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PostMapping("/assignments/{id}/resume")
    public AssignmentResponse resumeAssignment(
            @PathVariable UUID id,
            @RequestBody(required = false) ResumeAssignmentRequest request
    ) {
        CurrentActor actor = currentActorProvider.requireRole(Role.HEAD_DOCTOR);
        String reason = request != null ? request.reason() : null;
        return assignmentService.resumeAssignment(id, actor.userId(), actor.role(), reason);
    }
}
