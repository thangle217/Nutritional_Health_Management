package com.nhom12.nutrition.journal;

import com.nhom12.nutrition.auth.SecurityContextHelper;
import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
public class JournalController {

    private final JournalService service;

    public JournalController(JournalService service) {
        this.service = service;
    }

    @GetMapping("/food-journals/summary/today")
    @PreAuthorize("hasRole('PATIENT')")
    public JournalDtos.TodaySummaryResponse todaySummary() {
        return service.getTodaySummary(SecurityContextHelper.requireCurrentUser());
    }

    @GetMapping("/food-journals/history")
    @PreAuthorize("hasAnyRole('PATIENT', 'DOCTOR', 'HEAD_DOCTOR')")
    public List<JournalDtos.JournalHistoryDayView> history(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) UUID patientId) {
        return service.getHistory(SecurityContextHelper.requireCurrentUser(), from, to, patientId);
    }

    @GetMapping("/food-journals/{date}")
    @PreAuthorize("hasAnyRole('PATIENT', 'DOCTOR', 'HEAD_DOCTOR')")
    public JournalDtos.DailyJournalResponse getJournal(
            @PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(required = false) UUID patientId) {
        return service.getJournal(SecurityContextHelper.requireCurrentUser(), date, patientId);
    }

    @PutMapping("/food-journals/{date}")
    @PreAuthorize("hasRole('PATIENT')")
    public JournalDtos.DailyJournalResponse upsertJournal(
            @PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @Valid @RequestBody JournalDtos.UpsertJournalRequest request) {
        return service.upsertJournal(SecurityContextHelper.requireCurrentUser(), date, request);
    }

    @PostMapping("/food-journals/{date}/submit")
    @PreAuthorize("hasRole('PATIENT')")
    public JournalDtos.SubmitJournalResponse submitJournal(
            @PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestBody(required = false) JournalDtos.SubmitJournalRequest request) {
        return service.submitJournal(SecurityContextHelper.requireCurrentUser(), date, request);
    }

    @PostMapping("/food-journals/{date}/correction-requests")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('PATIENT')")
    public JournalDtos.CorrectionRequestView createCorrectionRequest(
            @PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @Valid @RequestBody JournalDtos.CorrectionRequestCreate request) {
        return service.createCorrectionRequest(SecurityContextHelper.requireCurrentUser(), date, request);
    }

    @GetMapping("/journal-correction-requests")
    @PreAuthorize("hasAnyRole('PATIENT', 'DOCTOR', 'HEAD_DOCTOR')")
    public List<JournalDtos.CorrectionRequestView> listCorrectionRequests() {
        return service.listCorrectionRequests(SecurityContextHelper.requireCurrentUser());
    }

    @PostMapping("/journal-correction-requests/{id}/review")
    @PreAuthorize("hasAnyRole('DOCTOR', 'HEAD_DOCTOR')")
    public JournalDtos.CorrectionRequestView reviewCorrectionRequest(
            @PathVariable UUID id,
            @Valid @RequestBody JournalDtos.CorrectionRequestReview request) {
        return service.reviewCorrectionRequest(SecurityContextHelper.requireCurrentUser(), id, request);
    }
}
