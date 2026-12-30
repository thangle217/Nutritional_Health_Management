package com.nhom12.nutrition.doctor;

import jakarta.persistence.LockModeType;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TrackingPauseRepository extends JpaRepository<TrackingPause, UUID> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from TrackingPause p where p.id = :id")
    Optional<TrackingPause> findForUpdate(UUID id);

    @Query(value = """
            SELECT DISTINCT p.patient_id FROM nutrition.tracking_pause p
            JOIN nutrition.assignment a ON a.id = p.assignment_id
            WHERE a.status = 'TRACKING' AND p.status = 'APPROVED'
              AND a.ended_at IS NULL AND (cast(:patientId as uuid) IS NULL OR p.patient_id = :patientId)
              AND :today BETWEEN p.start_date AND p.end_date
              AND NOT EXISTS (SELECT 1 FROM nutrition.tracking_event e
                  WHERE e.assignment_id = a.id AND e.event_type = 'RESUMED'
                  AND e.happened_at >= p.reviewed_at
                  AND cast(e.happened_at AT TIME ZONE 'Asia/Ho_Chi_Minh' as date) >= p.start_date)
            """, nativeQuery = true)
    List<UUID> duePatients(LocalDate today, UUID patientId);

    List<TrackingPause> findByPatientIdOrderByRequestedAtDesc(UUID patientId);

    List<TrackingPause> findByAssignmentIdOrderByRequestedAtDesc(UUID assignmentId);

    List<TrackingPause> findByAssignmentIdAndStatus(UUID assignmentId, TrackingPauseStatus status);

    List<TrackingPause> findByAssignmentIdAndStatusAndEndDateGreaterThanEqual(
            UUID assignmentId,
            TrackingPauseStatus status,
            LocalDate date
    );

    boolean existsByAssignmentIdAndStatus(UUID assignmentId, TrackingPauseStatus status);

    @Query("""
            SELECT CASE WHEN COUNT(tp) > 0 THEN true ELSE false END
            FROM TrackingPause tp
            WHERE tp.assignmentId = :assignmentId
              AND tp.status = com.nhom12.nutrition.doctor.TrackingPauseStatus.APPROVED
              AND tp.startDate <= :endDate
              AND tp.endDate >= :startDate
            """)
    boolean existsOverlappingApproved(
            @Param("assignmentId") UUID assignmentId,
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate
    );

    @Query("""
            SELECT tp
            FROM TrackingPause tp
            JOIN Assignment a ON a.id = tp.assignmentId
            WHERE tp.status = com.nhom12.nutrition.doctor.TrackingPauseStatus.APPROVED
              AND tp.startDate <= :today
              AND tp.endDate >= :today
              AND a.endedAt IS NULL
              AND a.status = com.nhom12.nutrition.doctor.AssignmentStatus.TRACKING
            """)
    List<TrackingPause> findDueApprovedPausesForTrackingAssignments(@Param("today") LocalDate today);

    @Query("""
            SELECT CASE WHEN COUNT(tp) > 0 THEN true ELSE false END
            FROM TrackingPause tp
            WHERE tp.assignmentId = :assignmentId
              AND tp.status = com.nhom12.nutrition.doctor.TrackingPauseStatus.APPROVED
              AND tp.startDate <= :date
              AND tp.endDate >= :date
            """)
    boolean existsApprovedCoveringDate(
            @Param("assignmentId") UUID assignmentId,
            @Param("date") LocalDate date
    );

    Page<TrackingPause> findByStatusOrderByRequestedAtDesc(TrackingPauseStatus status, Pageable pageable);

    Page<TrackingPause> findAllByOrderByRequestedAtDesc(Pageable pageable);

    @Query("""
            SELECT tp
            FROM TrackingPause tp
            JOIN Assignment a ON a.id = tp.assignmentId
            WHERE a.doctorId = :doctorId AND a.endedAt IS NULL
            ORDER BY tp.requestedAt DESC
            """)
    List<TrackingPause> findByDoctorIdOrderByRequestedAtDesc(@Param("doctorId") UUID doctorId);

    @Query("""
            SELECT tp
            FROM TrackingPause tp
            JOIN Assignment a ON a.id = tp.assignmentId
            WHERE a.doctorId = :doctorId AND a.endedAt IS NULL AND tp.status = :status
            ORDER BY tp.requestedAt DESC
            """)
    List<TrackingPause> findByDoctorIdAndStatusOrderByRequestedAtDesc(
            @Param("doctorId") UUID doctorId,
            @Param("status") TrackingPauseStatus status
    );
}
