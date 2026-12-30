package com.nhom12.nutrition.doctor;

import java.time.LocalDate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class TrackingPauseScheduler {
    private final TrackingPauseRepository pauses;
    private final TrackingPauseService service;
    private final TrackingPauseLifecycleJob lifecycleJob;

    public TrackingPauseScheduler(
            TrackingPauseRepository pauses,
            TrackingPauseService service,
            TrackingPauseLifecycleJob lifecycleJob
    ) {
        this.pauses = pauses;
        this.service = service;
        this.lifecycleJob = lifecycleJob;
    }

    @Scheduled(cron = "0 * * * * *", zone = "Asia/Ho_Chi_Minh")
    public void activateDuePauses() {
        LocalDate today = LocalDate.now(TrackingPauseService.VN_ZONE);
        for (var patientId : pauses.duePatients(today, null)) {
            service.activateDuePause(patientId);
        }
    }

    @Scheduled(cron = "0 5 0 * * *", zone = "Asia/Ho_Chi_Minh")
    public void resumeExpiredPauses() {
        lifecycleJob.resumeExpiredPauses(LocalDate.now(TrackingPauseService.VN_ZONE));
    }
}
