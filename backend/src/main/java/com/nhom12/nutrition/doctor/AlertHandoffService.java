package com.nhom12.nutrition.doctor;

import com.nhom12.nutrition.communication.NotificationOutboxService;
import com.nhom12.nutrition.communication.NotificationOutboxService.Channel;
import com.nhom12.nutrition.communication.NotificationOutboxService.Source;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

@Service
public class AlertHandoffService {
    private final JdbcTemplate jdbc;
    private final NotificationOutboxService outbox;

    public AlertHandoffService(JdbcTemplate jdbc, NotificationOutboxService outbox) {
        this.jdbc = jdbc;
        this.outbox = outbox;
    }

    void transfer(Assignment previous, Assignment next, UUID actor) {
        // Alert ownership follows the current assignment. The source assignment belongs to the SLA report.
        var open = jdbc.queryForList("""
                SELECT id FROM nutrition.alert WHERE patient_id = ? AND status IN ('OPEN','ACKNOWLEDGED')
                ORDER BY id FOR UPDATE
                """, UUID.class, next.getPatientId());
        for (UUID alert : open) {
            jdbc.update("""
                    INSERT INTO nutrition.alert_event (alert_id, actor_id, kind, payload)
                    VALUES (?, ?, 'TRANSFERRED', jsonb_build_object(
                        'fromAssignmentId', ?::uuid, 'toAssignmentId', ?::uuid,
                        'fromDoctorId', ?::uuid, 'toDoctorId', ?::uuid))
                    """, alert, actor, previous.getId(), next.getId(), previous.getDoctorId(), next.getDoctorId());
            outbox.enqueue(next.getDoctorId(), Channel.IN_APP, "TRANSFER:" + next.getId() + ":" + alert,
                    Source.ALERT, alert);
        }
    }
}
