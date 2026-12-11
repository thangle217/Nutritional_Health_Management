package com.nhom12.nutrition.communication;

import com.nhom12.nutrition.auth.Role;
import com.nhom12.nutrition.doctor.CurrentActor;
import com.nhom12.nutrition.doctor.CurrentActorProvider;
import java.util.UUID;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/conversations")
public class ChatController {
    public record SendRequest(UUID requestId, String body, boolean followUp) {}
    private final ChatService chat;
    private final CurrentActorProvider actors;

    public ChatController(ChatService chat, CurrentActorProvider actors) {
        this.chat = chat;
        this.actors = actors;
    }

    private CurrentActor actor() {
        return actors.requireRole(Role.PATIENT, Role.DOCTOR, Role.HEAD_DOCTOR);
    }

    @GetMapping
    public CommunicationPage<ChatService.ThreadView> list(@RequestParam(required = false) UUID patientId, Pageable page) {
        return chat.list(actor(), patientId, page);
    }

    @GetMapping("/{id}/messages")
    public CommunicationPage<ChatService.MessageView> messages(@PathVariable UUID id, Pageable page) {
        return chat.messages(actor(), id, page);
    }

    @PostMapping(value = "/{id}/messages", consumes = MediaType.APPLICATION_JSON_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public ChatService.Sent send(@PathVariable UUID id, @RequestBody SendRequest request) {
        return chat.send(actor(), id, request.requestId(), request.body(), request.followUp(), null);
    }

    @PostMapping(value = "/{id}/messages", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public ChatService.Sent upload(@PathVariable UUID id, @RequestParam(required = false) UUID requestId,
                                  @RequestParam(defaultValue = "") String body, @RequestParam MultipartFile file) {
        return chat.send(actor(), id, requestId, body, false, file);
    }
}
