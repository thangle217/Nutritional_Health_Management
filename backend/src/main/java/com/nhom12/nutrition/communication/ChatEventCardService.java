package com.nhom12.nutrition.communication;

import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

@Service
public class ChatEventCardService {
    private final JdbcTemplate jdbc;

    public ChatEventCardService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** Uses the assignment captured by the event, including when delivery is retried after transfer. */
    public boolean addFollowUp(UUID eventId, String summary) {
        return jdbc.update("""
                INSERT INTO nutrition.message (conversation_id, follow_up_event_id, body)
                SELECT c.id, f.id, ? FROM nutrition.follow_up_event f
                JOIN nutrition.conversation c ON c.assignment_id = f.assignment_id
                WHERE f.id = ? ON CONFLICT (follow_up_event_id) DO NOTHING
                """, summary, eventId) == 1;
    }
}
