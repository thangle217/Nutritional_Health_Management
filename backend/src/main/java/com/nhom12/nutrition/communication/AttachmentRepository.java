package com.nhom12.nutrition.communication;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface AttachmentRepository extends JpaRepository<Attachment, UUID> {

    List<Attachment> findByIntakeIdOrderByUploadedAtAsc(UUID intakeId);

    List<Attachment> findByMessageIdInOrderByUploadedAtAsc(List<UUID> messageIds);

    @Query(value = """
            SELECT EXISTS (SELECT 1 FROM nutrition.message m
                JOIN nutrition.conversation c ON c.id = m.conversation_id
                JOIN nutrition.assignment a ON a.id = c.assignment_id
                WHERE m.id = :messageId AND a.patient_id = :patientId AND
                    ((:patient AND a.patient_id = :userId) OR
                     (NOT :patient AND a.doctor_id = :userId AND a.ended_at IS NULL)))
            """, nativeQuery = true)
    boolean canReadMessageFile(UUID messageId, UUID patientId, UUID userId, boolean patient);
}
