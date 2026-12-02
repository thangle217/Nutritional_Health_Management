package com.nhom12.nutrition.doctor;

import java.util.UUID;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Component;

/**
 * Kiểm tra quyền sở hữu bệnh nhân theo phân công hiện hành ({@code ended_at IS NULL}), chặn
 * {@code 403 FORBIDDEN} đối với bác sĩ cũ sau khi đã kết thúc/điều chuyển ca.
 */
@Component
public class AssignmentAccessGuard {

    private final AssignmentRepository assignmentRepository;

    public AssignmentAccessGuard(AssignmentRepository assignmentRepository) {
        this.assignmentRepository = assignmentRepository;
    }

    public void requireActiveDoctor(UUID doctorId, UUID patientId) {
        if (!hasActiveAssignment(doctorId, patientId)) {
            throw new AccessDeniedException("Bạn không còn hoặc chưa được phân công theo dõi bệnh nhân này");
        }
    }

    public boolean hasActiveAssignment(UUID doctorId, UUID patientId) {
        return assignmentRepository.existsByPatientIdAndDoctorIdAndEndedAtIsNull(patientId, doctorId);
    }
}
