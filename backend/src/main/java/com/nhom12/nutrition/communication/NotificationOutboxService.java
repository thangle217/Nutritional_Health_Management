package com.nhom12.nutrition.communication;

import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

@Service
public class NotificationOutboxService {
    public enum Channel { IN_APP, EMAIL }
    public enum Source { MESSAGE, ALERT, FOLLOW_UP, APPOINTMENT, SAFETY_REVIEW, TRACKING_PAUSE, WORKFLOW }

    private final JdbcTemplate jdbc;

    public NotificationOutboxService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** Enqueues once per recipient, channel and business event, in the caller's transaction. */
    public boolean enqueue(UUID recipient, Channel channel, String eventKey, Source source, UUID sourceId) {
        if (eventKey == null || eventKey.isBlank() || source == null || sourceId == null) {
            throw new IllegalArgumentException("Cần mã sự kiện và đối tượng nguồn của thông báo");
        }
        return jdbc.update("""
                INSERT INTO nutrition.notification
                    (recipient_id, channel, event_key, alert_id, follow_up_event_id, appointment_id, safety_review_id)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT (recipient_id, channel, event_key) DO NOTHING
                """, recipient, channel.name(), eventKey,
                source == Source.ALERT ? sourceId : null, source == Source.FOLLOW_UP ? sourceId : null,
                source == Source.APPOINTMENT ? sourceId : null, source == Source.SAFETY_REVIEW ? sourceId : null) == 1;
    }
}
