package com.nhom12.nutrition.doctor;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import java.util.UUID;
import org.springframework.stereotype.Component;

/**
 * Thực hiện {@code SELECT ... FOR UPDATE} trực tiếp trên PostgreSQL cho bảng {@code patient} và
 * {@code clinician} mà không cần chỉnh sửa package {@code patient}.
 */
@Component
public class JpaRowLockService implements RowLockService {

    @PersistenceContext
    private EntityManager entityManager;

    @Override
    public boolean lockPatient(UUID patientId) {
        return !entityManager.createNativeQuery(
                        "SELECT id FROM nutrition.patient WHERE id = :id FOR UPDATE")
                .setParameter("id", patientId)
                .getResultList()
                .isEmpty();
    }

    @Override
    public boolean lockClinician(UUID doctorId) {
        return !entityManager.createNativeQuery(
                        "SELECT id FROM nutrition.clinician WHERE id = :id FOR UPDATE")
                .setParameter("id", doctorId)
                .getResultList()
                .isEmpty();
    }
}
