package com.nhom12.nutrition.communication;

import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AppointmentRepository extends JpaRepository<Appointment, UUID> {

    List<Appointment> findByPatientIdOrderByCreatedAtDesc(UUID patientId);

    Page<Appointment> findByStatusOrderByCreatedAtDesc(AppointmentStatus status, Pageable pageable);

    Page<Appointment> findAllByOrderByCreatedAtDesc(Pageable pageable);

    List<Appointment> findByConfirmedDoctorIdOrderByConfirmedStartAscCreatedAtDesc(UUID doctorId);
}
