package com.nhom12.nutrition.communication;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AppointmentRepository extends JpaRepository<Appointment, UUID> {

    List<Appointment> findByPatientIdOrderByCreatedAtDesc(UUID patientId);

    Page<Appointment> findByStatusOrderByCreatedAtDesc(AppointmentStatus status, Pageable pageable);

    Page<Appointment> findAllByOrderByCreatedAtDesc(Pageable pageable);

    List<Appointment> findByConfirmedDoctorIdOrderByConfirmedStartAscCreatedAtDesc(UUID doctorId);

    @Query("""
            SELECT CASE WHEN COUNT(a) > 0 THEN true ELSE false END
            FROM Appointment a
            WHERE a.confirmedDoctorId = :doctorId
              AND a.status = com.nhom12.nutrition.communication.AppointmentStatus.CONFIRMED
              AND a.id <> :excludeId
              AND a.confirmedStart < :end
              AND a.confirmedEnd > :start
            """)
    boolean existsDoctorConflict(
            @Param("doctorId") UUID doctorId,
            @Param("excludeId") UUID excludeId,
            @Param("start") Instant start,
            @Param("end") Instant end
    );
}
