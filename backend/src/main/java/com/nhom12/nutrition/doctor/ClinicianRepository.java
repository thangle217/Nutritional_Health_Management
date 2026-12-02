package com.nhom12.nutrition.doctor;

import jakarta.persistence.LockModeType;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ClinicianRepository extends JpaRepository<Clinician, UUID> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from Clinician c where c.id = :id")
    Optional<Clinician> findByIdForUpdate(@Param("id") UUID id);
}
