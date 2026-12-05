package com.nhom12.nutrition.report;

import com.nhom12.nutrition.auth.SecurityContextHelper;
import java.time.LocalDate;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/reports")
public class ReportController {

    private final ReportService service;

    public ReportController(ReportService service) {
        this.service = service;
    }

    @GetMapping("/{reportId}")
    @PreAuthorize("hasAnyRole('DOCTOR', 'HEAD_DOCTOR', 'ADMIN')")
    public ReportDtos.ReportResponse getReport(
            @PathVariable int reportId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return service.generateReport(SecurityContextHelper.requireCurrentUser(), reportId, from, to);
    }

    @GetMapping(value = "/{reportId}/export.csv", produces = "text/csv; charset=UTF-8")
    @PreAuthorize("hasAnyRole('DOCTOR', 'HEAD_DOCTOR', 'ADMIN')")
    public ResponseEntity<byte[]> exportCsv(
            @PathVariable int reportId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        byte[] csv = service.exportReportCsv(SecurityContextHelper.requireCurrentUser(), reportId, from, to);
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.parseMediaType("text/csv; charset=UTF-8"));
        headers.setContentDisposition(ContentDisposition.attachment().filename("report-" + reportId + ".csv").build());
        return ResponseEntity.ok().headers(headers).body(csv);
    }
}
