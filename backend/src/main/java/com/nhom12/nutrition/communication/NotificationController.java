package com.nhom12.nutrition.communication;

import com.nhom12.nutrition.doctor.CurrentActorProvider;
import java.time.Instant;
import java.util.UUID;
import org.springframework.data.domain.Pageable;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/notifications")
public class NotificationController {
    public record Notice(UUID id, String kind, Instant createdAt, Instant readAt) {}
    public record UnreadCountResponse(long unreadCount) {}

    private final CurrentActorProvider actors;
    private final JdbcTemplate jdbc;

    public NotificationController(CurrentActorProvider actors, JdbcTemplate jdbc) {
        this.actors = actors;
        this.jdbc = jdbc;
    }

    @GetMapping("/unread-count")
    public UnreadCountResponse unreadCount() {
        UUID user = actors.requireCurrentActor().userId();
        Long count = jdbc.queryForObject("""
                SELECT count(*) FROM nutrition.notification
                WHERE recipient_id = ? AND channel = 'IN_APP' AND read_at IS NULL
                """, Long.class, user);
        return new UnreadCountResponse(count == null ? 0L : count);
    }

    @GetMapping
    public CommunicationPage<Notice> list(Pageable page) {
        UUID user = actors.requireCurrentActor().userId();
        String direction = CommunicationPage.direction(page);
        var notices = jdbc.query("""
                SELECT n.id, n.created_at, n.read_at,
                       CASE WHEN n.event_key LIKE 'TRANSFER:%' THEN 'TRANSFER'
                            WHEN n.alert_id IS NOT NULL THEN 'ALERT'
                            WHEN n.appointment_id IS NOT NULL THEN 'APPOINTMENT'
                            WHEN n.safety_review_id IS NOT NULL THEN 'SAFETY_REVIEW'
                            WHEN f.id IS NOT NULL THEN f.event_type
                            WHEN n.event_key LIKE 'CHAT:%' THEN 'MESSAGE' ELSE 'NOTICE' END AS kind
                FROM nutrition.notification n
                LEFT JOIN nutrition.follow_up_event f ON f.id = n.follow_up_event_id
                WHERE n.recipient_id = ? AND n.channel = 'IN_APP'
                ORDER BY n.created_at""" + direction + ", n.id" + direction + " LIMIT ? OFFSET ?",
                (rs, i) -> new Notice(rs.getObject("id", UUID.class), rs.getString("kind"),
                        rs.getTimestamp("created_at").toInstant(),
                        rs.getTimestamp("read_at") == null ? null : rs.getTimestamp("read_at").toInstant()),
                user, CommunicationPage.size(page) + 1, CommunicationPage.offset(page));
        return CommunicationPage.from(notices, page);
    }

    @PatchMapping("/{id}/read")
    @ResponseStatus(org.springframework.http.HttpStatus.NO_CONTENT)
    public void read(@PathVariable UUID id) {
        UUID user = actors.requireCurrentActor().userId();
        int updated = jdbc.update("""
                UPDATE nutrition.notification SET read_at = coalesce(read_at, now())
                WHERE id = ? AND recipient_id = ? AND channel = 'IN_APP'
                """, id, user);
        if (updated == 0) throw new AccessDeniedException("Bạn không có quyền đọc thông báo này");
    }
}
