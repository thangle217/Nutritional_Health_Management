package com.nhom12.nutrition.communication;

import com.nhom12.nutrition.auth.Role;
import com.nhom12.nutrition.communication.NotificationOutboxService.Channel;
import com.nhom12.nutrition.communication.NotificationOutboxService.Source;
import com.nhom12.nutrition.doctor.CurrentActor;
import com.nhom12.nutrition.doctor.RowLockService;
import com.nhom12.nutrition.intake.dto.AttachmentResponse;
import com.nhom12.nutrition.shared.error.BusinessException;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;

@Service
public class ChatService {
    public record ThreadView(UUID id, UUID assignmentId, UUID patientId, UUID doctorId, String peerName,
                             String callPhone, boolean active, String assignmentStatus) {}
    public record MessageView(UUID id, UUID senderId, String body, String kind, UUID appointmentId,
                              Instant createdAt, List<AttachmentResponse> attachments) {}
    public record Sent(UUID id) {}

    private final JdbcTemplate jdbc;
    private final RowLockService locks;
    private final AttachmentRepository attachments;
    private final FileStorageService storage;
    private final NotificationOutboxService outbox;

    public ChatService(JdbcTemplate jdbc, RowLockService locks, AttachmentRepository attachments,
                       FileStorageService storage, NotificationOutboxService outbox) {
        this.jdbc = jdbc;
        this.locks = locks;
        this.attachments = attachments;
        this.storage = storage;
        this.outbox = outbox;
    }

    private static final String THREAD_FROM = """
            FROM nutrition.conversation c
            JOIN nutrition.assignment a ON a.id = c.assignment_id
            JOIN nutrition.app_user p ON p.id = a.patient_id
            JOIN nutrition.app_user d ON d.id = a.doctor_id
            JOIN nutrition.clinician cl ON cl.id = a.doctor_id
            """;

    private List<ThreadView> threads(CurrentActor actor, String conditions, Object... params) {
        boolean patient = actor.role() == Role.PATIENT;
        String peer = patient ? "d.full_name, cl.work_contact" :
                "p.full_name, CASE WHEN p.phone_verified_at IS NOT NULL THEN p.phone END";
        return jdbc.query("SELECT c.id, a.id, a.patient_id, a.doctor_id, a.ended_at IS NULL, a.status, " + peer + " "
                + THREAD_FROM + conditions, (rs, i) -> new ThreadView(rs.getObject(1, UUID.class),
                rs.getObject(2, UUID.class), rs.getObject(3, UUID.class), rs.getObject(4, UUID.class),
                rs.getString(7), rs.getBoolean(5) ? rs.getString(8) : null, rs.getBoolean(5), rs.getString(6)), params);
    }

    private String scope(CurrentActor actor) {
        return switch (actor.role()) {
            case PATIENT -> " WHERE a.patient_id = ?";
            case DOCTOR, HEAD_DOCTOR -> " WHERE a.doctor_id = ? AND a.ended_at IS NULL";
            default -> throw forbidden();
        };
    }

    public CommunicationPage<ThreadView> list(CurrentActor actor, UUID patientId, Pageable page) {
        String direction = CommunicationPage.direction(page);
        String where = scope(actor) + " AND (?::uuid IS NULL OR a.patient_id = ?)"
                + " ORDER BY (a.ended_at IS NULL) DESC, c.created_at" + direction + ", c.id" + direction
                + " LIMIT ? OFFSET ?";
        return CommunicationPage.from(threads(actor, where, actor.userId(), patientId, patientId,
                CommunicationPage.size(page) + 1, CommunicationPage.offset(page)), page);
    }

    private ThreadView requireThread(CurrentActor actor, UUID id) {
        return threads(actor, scope(actor) + " AND c.id = ?", actor.userId(), id)
                .stream().findFirst().orElseThrow(ChatService::forbidden);
    }

    // Alerts have their own immutable identifiers. Project them into the timeline alongside stored messages.
    private static final String TIMELINE = """
            SELECT m.id, m.sender_id, m.body, m.appointment_id, m.created_at,
                   coalesce(f.event_type, CASE WHEN m.appointment_id IS NOT NULL THEN 'APPOINTMENT' ELSE 'MESSAGE' END) AS kind
            FROM nutrition.message m LEFT JOIN nutrition.follow_up_event f ON f.id = m.follow_up_event_id
            WHERE m.conversation_id = ?
            UNION ALL
            SELECT al.id, NULL,
                   CASE
                       WHEN vm.kind = 'BP' AND vm.value_1 IS NOT NULL AND vm.value_2 IS NOT NULL
                           THEN 'Huyết áp ' || trim(trailing '.' from trim(trailing '0' from vm.value_1::text))
                                || '/' || trim(trailing '.' from trim(trailing '0' from vm.value_2::text)) || ' mmHg'
                       WHEN vm.kind = 'GLUCOSE' AND vm.value_1 IS NOT NULL
                           THEN 'Đường huyết ' || trim(trailing '.' from trim(trailing '0' from vm.value_1::text))
                                || ' ' || CASE WHEN vm.unit = 'MG_DL' THEN 'mg/dL' ELSE 'mmol/L' END
                       WHEN ca.actual_kcal IS NOT NULL AND ca.target_kcal IS NOT NULL
                           THEN 'Năng lượng ' || trim(trailing '.' from trim(trailing '0' from ca.actual_kcal::text))
                                || ' / ' || trim(trailing '.' from trim(trailing '0' from ca.target_kcal::text)) || ' kcal'
                       ELSE NULL
                   END,
                   NULL, al.occurred_at, al.type
            FROM nutrition.alert al
            LEFT JOIN nutrition.vital_assessment va ON va.id = al.vital_assessment_id
            LEFT JOIN nutrition.vital_measurement vm ON vm.id = va.measurement_id
            LEFT JOIN nutrition.calorie_assessment ca ON ca.id = al.calorie_assessment_id
            WHERE al.assignment_id = ?
            """;

    @Transactional(readOnly = true)
    public CommunicationPage<MessageView> messages(CurrentActor actor, UUID id, Pageable page) {
        ThreadView thread = requireThread(actor, id);
        String direction = CommunicationPage.direction(page);
        var rows = jdbc.query(TIMELINE + " ORDER BY created_at" + direction + ", id" + direction + " LIMIT ? OFFSET ?",
                (rs, i) -> new MessageView(rs.getObject("id", UUID.class), rs.getObject("sender_id", UUID.class),
                        rs.getString("body"), rs.getString("kind"), rs.getObject("appointment_id", UUID.class),
                        rs.getTimestamp("created_at").toInstant(), List.of()),
                id, thread.assignmentId(), CommunicationPage.size(page) + 1, CommunicationPage.offset(page));
        var result = CommunicationPage.from(rows, page);
        var ids = result.content().stream().filter(m -> m.senderId() != null).map(MessageView::id).toList();
        Map<UUID, List<AttachmentResponse>> files = ids.isEmpty() ? Map.of() :
                attachments.findByMessageIdInOrderByUploadedAtAsc(ids).stream().collect(Collectors.groupingBy(
                        Attachment::getMessageId, Collectors.mapping(a -> new AttachmentResponse(a.getId(),
                                a.getFileName(), a.getMimeType(), a.getSizeBytes(), a.getUploadedAt(),
                                "/api/v1/attachments/" + a.getId() + "/download"), Collectors.toList())));
        return new CommunicationPage<>(result.content().stream().map(m -> new MessageView(m.id(), m.senderId(),
                m.body(), m.kind(), m.appointmentId(), m.createdAt(), files.getOrDefault(m.id(), List.of()))).toList(),
                result.hasNext());
    }

    @Transactional
    public Sent send(CurrentActor actor, UUID id, UUID requestId, String text, boolean followUp, MultipartFile file) {
        ThreadView initial = requireThread(actor, id);
        // Serialize writes with assignOrTransfer, then recheck ownership after obtaining its patient lock.
        locks.lockPatient(initial.patientId());
        ThreadView thread = requireThread(actor, id);
        if (!thread.active() || (followUp && actor.role() == Role.PATIENT)) throw forbidden();
        UUID messageId = requestId == null ? UUID.randomUUID() : requestId;
        if (requestId != null && Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS (SELECT 1 FROM nutrition.message WHERE id = ? AND conversation_id = ? AND sender_id = ?)
                """, Boolean.class, requestId, id, actor.userId()))) {
            return new Sent(requestId);
        }
        String body = text == null ? "" : text.strip();
        if (body.length() > 4000 || (body.isEmpty() && file == null && !followUp)) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_MESSAGE",
                    "Nhập tin nhắn tối đa 4000 ký tự, chọn tệp hoặc đề nghị tái khám");
        }
        UUID appointmentId = null;
        if (followUp) {
            appointmentId = jdbc.queryForObject("""
                    INSERT INTO nutrition.appointment (patient_id, assignment_id, requested_by, request_type, patient_reason)
                    VALUES (?, ?, ?, 'FOLLOW_UP', ?) RETURNING id
                    """, UUID.class, thread.patientId(), thread.assignmentId(), actor.userId(), body);
        }
        if (body.isEmpty()) body = followUp ? "Đề nghị tái khám" : "Tệp đính kèm";
        int inserted = jdbc.update("""
                INSERT INTO nutrition.message (id, conversation_id, sender_id, body, appointment_id)
                VALUES (?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING
                """, messageId, id, actor.userId(), body, appointmentId);
        if (inserted == 0) throw new BusinessException(HttpStatus.CONFLICT, "MESSAGE_ID_IN_USE", "Mã gửi tin đã được sử dụng");
        if (file != null) storeAttachment(thread.patientId(), actor.userId(), messageId, file);
        boolean fromPatient = actor.role() == Role.PATIENT;
        if (fromPatient) {
            jdbc.update("INSERT INTO nutrition.patient_interaction (patient_id, kind) VALUES (?, 'CHAT_MESSAGE')",
                    thread.patientId());
        }
        outbox.enqueue(fromPatient ? thread.doctorId() : thread.patientId(), Channel.IN_APP, "CHAT:" + messageId,
                followUp ? Source.APPOINTMENT : Source.MESSAGE, followUp ? appointmentId : messageId);
        return new Sent(messageId);
    }

    private void storeAttachment(UUID patient, UUID actor, UUID message, MultipartFile file) {
        var stored = storage.store(file);
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCompletion(int status) {
                if (status == STATUS_ROLLED_BACK) storage.deleteQuietly(stored.objectKey());
            }
        });
        jdbc.update("""
                INSERT INTO nutrition.attachment (patient_id, uploaded_by, message_id, object_key, file_name, mime_type, size_bytes)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """, patient, actor, message, stored.objectKey(), stored.fileName(), stored.mimeType(), stored.sizeBytes());
    }

    private static AccessDeniedException forbidden() {
        return new AccessDeniedException("Bạn không có quyền thực hiện thao tác trong hội thoại này");
    }
}
