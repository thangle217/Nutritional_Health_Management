package com.nhom12.nutrition.report;

import com.nhom12.nutrition.journal.CalorieEvaluator;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class FollowUpJobService {

    private static final Logger log = LoggerFactory.getLogger(FollowUpJobService.class);
    private static final DateTimeFormatter VN_DATE = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    private final FollowUpJobStore store;
    private final Clock clock;

    @Autowired
    public FollowUpJobService(FollowUpJobStore store) {
        this(store, Clock.systemUTC());
    }

    FollowUpJobService(FollowUpJobStore store, Clock clock) {
        this.store = store;
        this.clock = clock;
    }

    @Scheduled(cron = "0 15 0 * * *", zone = "Asia/Ho_Chi_Minh")
    public void scheduledComplianceSweep() {
        LocalDate todayVn = LocalDate.now(clock.withZone(CalorieEvaluator.VIETNAM_ZONE));
        runComplianceSweep(todayVn);
    }

    @Scheduled(cron = "0 30 0 * * *", zone = "Asia/Ho_Chi_Minh")
    public void scheduledPrescriptionExpirySweep() {
        LocalDate todayVn = LocalDate.now(clock.withZone(CalorieEvaluator.VIETNAM_ZONE));
        runPrescriptionExpirySweep(todayVn);
    }

    /**
     * BR-06: Sweep active TRACKING assignments, skipping APPROVED tracking_pause days.
     * Day 2 -> JOURNAL_NOT_SUBMITTED
     * Day 3 -> MISSED_DATA_REMINDER
     * Day 6 -> AUTO_SUSPENDED
     */
    @Transactional
    public JobRunSummary runComplianceSweep(LocalDate asOfDateVn) {
        Long runId = store.startOperationRun("BR06_COMPLIANCE_SWEEP", "{\"asOfDate\":\"" + asOfDateVn + "\"}");
        int eventsCreated = 0;
        int autoSuspended = 0;
        try {
            LocalDate checkDate = asOfDateVn.minusDays(1);
            List<FollowUpJobStore.TrackingAssignment> assignments = store.findActiveTrackingAssignments();
            for (FollowUpJobStore.TrackingAssignment a : assignments) {
                LocalDate startedDateVn = a.startedAt().atZone(CalorieEvaluator.VIETNAM_ZONE).toLocalDate();
                if (!checkDate.isAfter(startedDateVn)) {
                    continue;
                }
                if (store.isDateApprovedPaused(a.patientId(), checkDate)) {
                    continue;
                }

                int missedDays = 0;
                FollowUpJobStore.DayComplianceStatus latestMissState = null;
                LocalDate cursor = checkDate;
                int guard = 0;
                while (!cursor.isBefore(startedDateVn) && missedDays < 6 && guard < 60) {
                    guard++;
                    if (store.isDateApprovedPaused(a.patientId(), cursor)) {
                        cursor = cursor.minusDays(1);
                        continue;
                    }
                    FollowUpJobStore.DayComplianceStatus status = store.findDayCompliance(a.patientId(), cursor);
                    if (status == FollowUpJobStore.DayComplianceStatus.COMPLIANT) {
                        break;
                    }
                    if (latestMissState == null) {
                        latestMissState = status;
                    }
                    missedDays++;
                    cursor = cursor.minusDays(1);
                }

                if (missedDays >= 2 && latestMissState != null) {
                    String missLabel = switch (latestMissState) {
                        case NOT_STARTED -> "chưa ghi bữa nào";
                        case INCOMPLETE -> "chưa ghi đủ bữa";
                        case RECORDED_BUT_NOT_SENT -> "đã ghi nhưng chưa gửi";
                        case COMPLIANT -> "đã nộp";
                    };
                    boolean created = store.insertFollowUpEventIfAbsent(
                            a.patientId(), a.id(), null, checkDate,
                            "JOURNAL_NOT_SUBMITTED",
                            "BR06_D2:" + a.id() + ":" + checkDate,
                            latestMissState.name(),
                            "Bệnh nhân chưa gửi nhật ký ngày " + checkDate.format(VN_DATE) + " (" + missLabel + ").",
                            List.of(a.doctorId())
                    );
                    if (created) eventsCreated++;
                }
                if (missedDays >= 3) {
                    boolean created = store.insertFollowUpEventIfAbsent(
                            a.patientId(), a.id(), null, checkDate,
                            "MISSED_DATA_REMINDER",
                            "BR06_D3:" + a.id() + ":" + checkDate,
                            null,
                            "Nhắc tuân thủ ngày thứ " + missedDays + " không ghi dữ liệu liên tiếp (trừ ngày tạm dừng được duyệt).",
                            List.of(a.patientId(), a.doctorId())
                    );
                    if (created) eventsCreated++;
                }
                if (missedDays >= 6) {
                    boolean created = store.insertFollowUpEventIfAbsent(
                            a.patientId(), a.id(), null, checkDate,
                            "AUTO_SUSPENDED",
                            "BR06_D6:" + a.id() + ":" + checkDate,
                            null,
                            "Hệ thống tự động tạm ngưng theo dõi do 6 ngày liên tiếp không có dữ liệu tuân thủ.",
                            List.of(a.patientId(), a.doctorId())
                    );
                    if (created) {
                        store.autoSuspendAssignment(a.id(), a.patientId(),
                                "BR-06: 6 ngày liên tiếp không nộp nhật ký tính đến " + checkDate.format(VN_DATE));
                        eventsCreated++;
                        autoSuspended++;
                    }
                }
            }
            String meta = "{\"asOfDate\":\"" + asOfDateVn + "\",\"eventsCreated\":" + eventsCreated
                    + ",\"autoSuspended\":" + autoSuspended + "}";
            store.finishOperationRun(runId, "SUCCEEDED", clock.instant(), meta);
            return new JobRunSummary(runId, "BR06_COMPLIANCE_SWEEP", "SUCCEEDED", eventsCreated, autoSuspended);
        } catch (RuntimeException ex) {
            log.error("BR-06 compliance sweep failed", ex);
            store.finishOperationRun(runId, "FAILED", clock.instant(), "{\"error\":\"failed\"}");
            throw ex;
        }
    }

    /**
     * BR-07: Remind 3 days before prescription end_date in Asia/Ho_Chi_Minh.
     */
    @Transactional
    public JobRunSummary runPrescriptionExpirySweep(LocalDate asOfDateVn) {
        Long runId = store.startOperationRun("BR07_PRESCRIPTION_DUE_SWEEP", "{\"asOfDate\":\"" + asOfDateVn + "\"}");
        int eventsCreated = 0;
        try {
            int expiredCount = store.expireOverduePrescriptions(asOfDateVn);
            LocalDate targetEndDate = asOfDateVn.plusDays(3);
            List<FollowUpJobStore.ExpiringPrescription> expiring = store.findPrescriptionsExpiringOn(targetEndDate);
            for (FollowUpJobStore.ExpiringPrescription p : expiring) {
                boolean created = store.insertFollowUpEventIfAbsent(
                        p.patientId(), p.assignmentId(), p.prescriptionId(), asOfDateVn,
                        "PRESCRIPTION_DUE",
                        "BR07:" + p.prescriptionId() + ":" + p.endDate(),
                        null,
                        "Phiếu chỉ định sắp hết hạn vào ngày " + p.endDate().format(VN_DATE) + " (còn 3 ngày). Vui lòng đánh giá và lên kỳ mới.",
                        List.of(p.doctorId())
                );
                if (created) {
                    eventsCreated++;
                }
            }
            String meta = "{\"asOfDate\":\"" + asOfDateVn + "\",\"targetEndDate\":\"" + targetEndDate
                    + "\",\"expiredCount\":" + expiredCount
                    + ",\"eventsCreated\":" + eventsCreated + "}";
            store.finishOperationRun(runId, "SUCCEEDED", clock.instant(), meta);
            return new JobRunSummary(runId, "BR07_PRESCRIPTION_DUE_SWEEP", "SUCCEEDED", eventsCreated, 0);
        } catch (RuntimeException ex) {
            log.error("BR-07 prescription due sweep failed", ex);
            store.finishOperationRun(runId, "FAILED", clock.instant(), "{\"error\":\"failed\"}");
            throw ex;
        }
    }

    public record JobRunSummary(Long operationRunId, String taskCode, String status, int eventsCreated, int autoSuspended) {
    }
}
