package com.nhom12.nutrition.doctor;

import java.util.UUID;

/**
 * Khóa bi quan theo thứ tự cố định {@code patient -> clinician} để tránh deadlock và vượt quá
 * giới hạn 30 ca {@code TRACKING} khi nhiều yêu cầu phân công chạy đồng thời.
 */
public interface RowLockService {

    boolean lockPatient(UUID patientId);

    boolean lockClinician(UUID doctorId);

    boolean lockActiveClinician(UUID doctorId);
}
