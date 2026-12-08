package com.nhom12.nutrition.doctor;

import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TrackingPauseRepository extends JpaRepository<TrackingPause, UUID> {

    List<TrackingPause> findByPatientIdOrderByRequestedAtDesc(UUID patientId);

    List<TrackingPause> findByAssignmentIdOrderByRequestedAtDesc(UUID assignmentId);

    boolean existsByAssignmentIdAndStatus(UUID assignmentId, TrackingPauseStatus status);

    Page<TrackingPause> findByStatusOrderByRequestedAtDesc(TrackingPauseStatus status, Pageable pageable);

    Page<TrackingPause> findAllByOrderByRequestedAtDesc(Pageable pageable);

    @Query("""
            SELECT tp
            FROM TrackingPause tp
            JOIN Assignment a ON a.id = tp.assignmentId
            WHERE a.doctorId = :doctorId
            ORDER BY tp.requestedAt DESC
            """)
    List<TrackingPause> findByDoctorIdOrderByRequestedAtDesc(@Param("doctorId") UUID doctorId);

    @Query("""
            SELECT tp
            FROM TrackingPause tp
            JOIN Assignment a ON a.id = tp.assignmentId
            WHERE a.doctorId = :doctorId AND tp.status = :status
            ORDER BY tp.requestedAt DESC
            """)
    List<TrackingPause> findByDoctorIdAndStatusOrderByRequestedAtDesc(
            @Param("doctorId") UUID doctorId,
            @Param("status") TrackingPauseStatus status
    );
}
