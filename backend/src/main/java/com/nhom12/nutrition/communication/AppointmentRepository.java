package com.nhom12.nutrition.communication;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AppointmentRepository extends JpaRepository<Appointment, UUID> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select a from Appointment a where a.id = :id")
    Optional<Appointment> findForUpdate(UUID id);

    @Query(value = """
            SELECT EXISTS (SELECT 1 FROM nutrition.appointment
                WHERE status = 'CONFIRMED' AND id <> :id
                  AND (patient_id = :patient OR confirmed_doctor_id = :doctor)
                  AND confirmed_start < :finish AND confirmed_end > :start)
            """, nativeQuery = true)
    boolean overlaps(UUID id, UUID patient, UUID doctor, Instant start, Instant finish);

    List<Appointment> findByPatientIdOrderByCreatedAtDesc(UUID patientId);

    Page<Appointment> findByStatusOrderByCreatedAtDesc(AppointmentStatus status, Pageable pageable);

    Page<Appointment> findAllByOrderByCreatedAtDesc(Pageable pageable);

    List<Appointment> findByConfirmedDoctorIdOrderByConfirmedStartAscCreatedAtDesc(UUID doctorId);
}
