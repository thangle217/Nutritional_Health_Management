package com.nhom12.nutrition.doctor;

import com.nhom12.nutrition.doctor.dto.DoctorPatientSummaryResponse;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AssignmentRepository extends JpaRepository<Assignment, UUID> {

    Optional<Assignment> findByPatientIdAndEndedAtIsNull(UUID patientId);

    List<Assignment> findByDoctorIdAndStatusAndEndedAtIsNullOrderByActiveSlotAsc(
            UUID doctorId,
            AssignmentStatus status
    );

    Page<Assignment> findByDoctorIdAndEndedAtIsNull(UUID doctorId, Pageable pageable);

    long countByDoctorIdAndStatusAndEndedAtIsNull(UUID doctorId, AssignmentStatus status);

    boolean existsByPatientIdAndDoctorIdAndEndedAtIsNull(UUID patientId, UUID doctorId);

    @Query(
            value = """
                    SELECT new com.nhom12.nutrition.doctor.dto.DoctorPatientSummaryResponse(
                        a.id, a.patientId, p.patientCode, u.fullName, a.status, a.activeSlot, a.startedAt
                    )
                    FROM Assignment a
                    JOIN Patient p ON p.id = a.patientId
                    JOIN AppUser u ON u.id = p.id
                    WHERE a.doctorId = :doctorId AND a.endedAt IS NULL
                    ORDER BY a.activeSlot ASC NULLS LAST, a.startedAt DESC
                    """,
            countQuery = "SELECT count(a) FROM Assignment a WHERE a.doctorId = :doctorId AND a.endedAt IS NULL"
    )
    Page<DoctorPatientSummaryResponse> findActivePatientSummaries(
            @Param("doctorId") UUID doctorId,
            Pageable pageable
    );

    @Query(
            value = """
                    SELECT l.doctor_id AS "doctorId",
                           u.full_name AS "fullName",
                           c.role AS "role",
                           c.specialty AS "specialty",
                           c.work_contact AS "workContact",
                           l.tracking_count AS "trackingCount",
                           l.other_assigned_count AS "otherAssignedCount"
                    FROM nutrition.doctor_tracking_load l
                    JOIN nutrition.clinician c ON c.id = l.doctor_id
                    JOIN nutrition.app_user u ON u.id = c.id
                    ORDER BY u.full_name ASC
                    """,
            nativeQuery = true
    )
    List<DoctorLoadProjection> findAllDoctorTrackingLoads();

    @Query(
            value = """
                    SELECT l.doctor_id AS "doctorId",
                           u.full_name AS "fullName",
                           c.role AS "role",
                           c.specialty AS "specialty",
                           c.work_contact AS "workContact",
                           l.tracking_count AS "trackingCount",
                           l.other_assigned_count AS "otherAssignedCount"
                    FROM nutrition.doctor_tracking_load l
                    JOIN nutrition.clinician c ON c.id = l.doctor_id
                    JOIN nutrition.app_user u ON u.id = c.id
                    WHERE l.doctor_id = :doctorId
                    """,
            nativeQuery = true
    )
    Optional<DoctorLoadProjection> findDoctorTrackingLoadByDoctorId(@Param("doctorId") UUID doctorId);

    interface DoctorLoadProjection {
        UUID getDoctorId();

        String getFullName();

        String getRole();

        String getSpecialty();

        String getWorkContact();

        long getTrackingCount();

        long getOtherAssignedCount();
    }
}
