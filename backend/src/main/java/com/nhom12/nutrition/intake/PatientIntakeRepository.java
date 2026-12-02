package com.nhom12.nutrition.intake;

import com.nhom12.nutrition.patient.IntakeStatus;
import com.nhom12.nutrition.patient.PatientIntake;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PatientIntakeRepository extends JpaRepository<PatientIntake, UUID> {

    List<PatientIntake> findByPatientIdOrderBySubmittedAtDescIdDesc(UUID patientId);

    boolean existsByPatientIdAndStatusIn(UUID patientId, Collection<IntakeStatus> statuses);

    boolean existsByPatientIdAndStatus(UUID patientId, IntakeStatus status);

    Page<PatientIntake> findByStatus(IntakeStatus status, Pageable pageable);

    Page<PatientIntake> findAll(Pageable pageable);
}
