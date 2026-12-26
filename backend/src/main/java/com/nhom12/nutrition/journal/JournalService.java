package com.nhom12.nutrition.journal;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.nhom12.nutrition.auth.CurrentUser;
import com.nhom12.nutrition.auth.Role;
import com.nhom12.nutrition.mealplan.MealSlot;
import com.nhom12.nutrition.shared.error.BusinessException;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.EnumMap;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class JournalService {

    private final JournalStore store;
    private final ObjectMapper mapper;
    private final Clock clock;

    @Autowired
    public JournalService(JournalStore store, ObjectMapper mapper) {
        this(store, mapper, Clock.systemUTC());
    }

    JournalService(JournalStore store, ObjectMapper mapper, Clock clock) {
        this.store = store;
        this.mapper = mapper;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public JournalDtos.DailyJournalResponse getJournal(CurrentUser user, LocalDate date, UUID requestedPatientId) {
        UUID patientId = resolveTargetPatient(user, requestedPatientId, false);
        return buildJournalView(patientId, date);
    }

    @Transactional
    public JournalDtos.DailyJournalResponse upsertJournal(CurrentUser user, LocalDate date,
                                                          JournalDtos.UpsertJournalRequest request) {
        UUID patientId = requireTrackingPatient(user);
        Instant now = clock.instant();
        if (!CalorieEvaluator.isWithinEditWindow(date, now)) {
            throw new BusinessException(HttpStatus.CONFLICT, "JOURNAL_EDIT_WINDOW_EXPIRED",
                    "Đã quá hạn 48 giờ tự chỉnh sửa nhật ký (theo giờ Việt Nam). Vui lòng gửi yêu cầu hiệu chỉnh cho bác sĩ.");
        }

        JournalStore.JournalHeader existing = store.findJournal(patientId, date).orElse(null);
        JsonNode beforeSummary = existing != null ? snapshotSummary(patientId, date) : null;

        JournalStore.AppliedDayTarget target = store.findAppliedPrescriptionTarget(patientId, date).orElse(null);
        store.ensureJournalExists(patientId, date, target != null ? target.dayId() : null);

        List<JournalStore.PreparedMeal> preparedMeals = prepareMeals(request.meals());
        store.replaceMealsAndItems(patientId, date, preparedMeals);

        List<Integer> waterList = request.waterEntries() == null
                ? List.of()
                : request.waterEntries().stream().map(JournalDtos.WaterInput::quantityMl).toList();
        store.replaceWaterEntries(patientId, date, waterList);
        store.recordPatientInteraction(patientId);

        if (existing != null && "SUBMITTED".equals(existing.state())) {
            JsonNode afterSummary = snapshotSummary(patientId, date);
            String reason = request.revisionReason() != null && !request.revisionReason().isBlank()
                    ? request.revisionReason().trim()
                    : "Bệnh nhân tự chỉnh sửa trong hạn 48 giờ";
            store.insertRevision(patientId, date, user.userId(), reason, beforeSummary, afterSummary);
            evaluateAndUpsertCalorieAlert(patientId, date, user.userId(), now);
        }

        return buildJournalView(patientId, date);
    }

    @Transactional
    public JournalDtos.SubmitJournalResponse submitJournal(CurrentUser user, LocalDate date,
                                                           JournalDtos.SubmitJournalRequest request) {
        UUID patientId = requireTrackingPatient(user);
        Instant now = clock.instant();
        if (!CalorieEvaluator.isWithinEditWindow(date, now)) {
            throw new BusinessException(HttpStatus.CONFLICT, "JOURNAL_EDIT_WINDOW_EXPIRED",
                    "Đã quá hạn 48 giờ gửi nhật ký ngày này.");
        }

        JournalStore.AppliedDayTarget target = store.findAppliedPrescriptionTarget(patientId, date).orElse(null);
        store.ensureJournalExists(patientId, date, target != null ? target.dayId() : null);

        List<JournalStore.MealRow> meals = store.findMeals(patientId, date);
        List<MealSlot> missingSlots = computeMissingSlots(meals);
        if (!missingSlots.isEmpty() && (request == null || !request.confirmMissingMeals())) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "MISSING_MEAL_SLOTS",
                    "Còn " + missingSlots.size() + " bữa chưa ghi nhận. Xác nhận gửi nhật ký khi thiếu bữa nếu bạn muốn tiếp tục.");
        }

        store.markSubmitted(patientId, date, now);
        store.recordPatientInteraction(patientId);

        AlertOutcome alertOutcome = evaluateAndUpsertCalorieAlert(patientId, date, user.userId(), now);

        JournalStore.ActiveAssignment assignment = store.findActiveAssignment(patientId).orElse(null);
        JournalDtos.DailyJournalResponse view = buildJournalView(patientId, date);
        String summaryText = buildChatSummaryText(date, view, alertOutcome.yellowTriggered());
        boolean chatCardCreated = store.createSubmittedFollowUpAndChatCard(
                patientId,
                assignment != null ? assignment.id() : null,
                assignment != null ? assignment.doctorId() : null,
                date,
                summaryText
        );

        return new JournalDtos.SubmitJournalResponse(
                view,
                alertOutcome.yellowTriggered(),
                alertOutcome.alertId(),
                chatCardCreated,
                missingSlots
        );
    }

    @Transactional
    public JournalDtos.CorrectionRequestView createCorrectionRequest(CurrentUser user, LocalDate date,
                                                                     JournalDtos.CorrectionRequestCreate request) {
        UUID patientId = requireTrackingPatient(user);
        Instant now = clock.instant();
        if (CalorieEvaluator.isWithinEditWindow(date, now)) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "STILL_WITHIN_EDIT_WINDOW",
                    "Nhật ký vẫn còn trong hạn 48 giờ tự chỉnh sửa. Bạn có thể sửa trực tiếp mà không cần gửi yêu cầu hiệu chỉnh.");
        }
        UUID id = store.insertCorrectionRequest(patientId, date, request.patientReason().trim(), request.proposedChange());
        return store.findCorrectionRequestById(id).orElseThrow();
    }

    @Transactional(readOnly = true)
    public List<JournalDtos.CorrectionRequestView> listCorrectionRequests(CurrentUser user) {
        if (user.role() == Role.PATIENT) {
            return store.listCorrectionRequestsForPatient(requirePatientSelf(user));
        }
        if (user.role() == Role.DOCTOR) {
            if (user.clinicianId() == null) {
                throw new BusinessException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Tài khoản không gắn hồ sơ bác sĩ");
            }
            return store.listCorrectionRequestsForDoctor(user.clinicianId());
        }
        if (user.role() == Role.HEAD_DOCTOR) {
            return store.listAllCorrectionRequests();
        }
        throw new BusinessException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Không có quyền xem yêu cầu hiệu chỉnh nhật ký");
    }

    @Transactional
    public JournalDtos.CorrectionRequestView reviewCorrectionRequest(CurrentUser user, UUID requestId,
                                                                     JournalDtos.CorrectionRequestReview request) {
        if (user.role() != Role.DOCTOR && user.role() != Role.HEAD_DOCTOR) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Chỉ bác sĩ hoặc trưởng khoa được duyệt hiệu chỉnh nhật ký");
        }
        if (user.clinicianId() == null) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Tài khoản không gắn hồ sơ bác sĩ");
        }
        JournalDtos.CorrectionRequestView existing = store.findCorrectionRequestById(requestId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Không tìm thấy yêu cầu hiệu chỉnh"));

        if (user.role() == Role.DOCTOR && !store.isDoctorAssignedToPatient(user.clinicianId(), existing.patientId())) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Bạn không phụ trách bệnh nhân này");
        }
        if (!"OPEN".equals(existing.status())) {
            throw new BusinessException(HttpStatus.CONFLICT, "ALREADY_REVIEWED", "Yêu cầu hiệu chỉnh này đã được xử lý");
        }

        Instant now = clock.instant();
        store.reviewCorrectionRequest(requestId, request.decision(), user.clinicianId(), request.response().trim(), now);

        if ("APPROVED".equals(request.decision())) {
            JsonNode before = snapshotSummary(existing.patientId(), existing.journalDate());
            store.ensureJournalExists(existing.patientId(), existing.journalDate(), null);
            store.insertRevision(
                    existing.patientId(),
                    existing.journalDate(),
                    user.userId(),
                    "Duyệt hiệu chỉnh sau 48h: " + request.response().trim(),
                    before,
                    existing.proposedChange()
            );
            evaluateAndUpsertCalorieAlert(existing.patientId(), existing.journalDate(), user.userId(), now);
        }

        return store.findCorrectionRequestById(requestId).orElseThrow();
    }

    @Transactional(readOnly = true)
    public JournalDtos.TodaySummaryResponse getTodaySummary(CurrentUser user) {
        UUID patientId = requirePatientSelf(user);
        LocalDate today = LocalDate.now(clock.withZone(CalorieEvaluator.VIETNAM_ZONE));
        JournalDtos.DailyJournalResponse view = buildJournalView(patientId, today);
        int requiredVitals = store.countRequiredVitalsOnDate(patientId, today);
        return new JournalDtos.TodaySummaryResponse(
                today,
                view.state(),
                view.meals().size(),
                MealSlot.values().length,
                view.totalKcal(),
                view.targetKcal(),
                view.totalWaterMl(),
                view.calorieAssessment() != null ? view.calorieAssessment().state() : "NOT_ASSESSED",
                view.calorieAssessment() != null ? view.calorieAssessment().deviationPercent() : null,
                view.editable(),
                requiredVitals
        );
    }

    private AlertOutcome evaluateAndUpsertCalorieAlert(UUID patientId, LocalDate date, UUID actorId, Instant now) {
        JournalStore.DailySummaryTotals totals = store.findSummaryTotals(patientId, date).orElse(null);
        JournalStore.AppliedDayTarget target = store.findAppliedPrescriptionTarget(patientId, date).orElse(null);

        BigDecimal actualKcal = totals != null ? totals.totalKcal() : null;
        BigDecimal targetKcal = target != null ? target.targetKcal() : null;
        CalorieEvaluator.Evaluation eval = CalorieEvaluator.evaluate(actualKcal, targetKcal);

        String reason = null;
        if ("NOT_ASSESSED".equals(eval.state())) {
            reason = targetKcal == null ? "Không có mục tiêu Calo từ phiếu chỉ định" : "Chưa đủ dữ liệu Calo để đánh giá";
        } else if (eval.yellowAlert()) {
            reason = "Lệch Calo " + eval.deviationPercent() + "% vượt ngưỡng 15% (cảnh báo theo ngưỡng cấu hình, không phải chẩn đoán y khoa)";
        }

        UUID assessmentId = store.insertCalorieAssessment(
                patientId, date, eval.state(), actualKcal, targetKcal, reason);

        if (eval.yellowAlert()) {
            JournalStore.ActiveAssignment assignment = store.findActiveAssignment(patientId).orElse(null);
            UUID alertId = store.upsertYellowAlert(
                    patientId,
                    assignment != null ? assignment.id() : null,
                    date,
                    assessmentId,
                    actorId,
                    now
            );
            if (assignment != null) {
                store.queueDoctorAlertNotification(
                        assignment.doctorId(), alertId, "YELLOW_CALORIE:" + patientId + ":" + date);
            }
            return new AlertOutcome(true, alertId);
        }
        return new AlertOutcome(false, null);
    }

    private List<JournalStore.PreparedMeal> prepareMeals(List<JournalDtos.MealInput> inputs) {
        if (inputs == null) {
            return List.of();
        }
        List<JournalStore.PreparedMeal> result = new ArrayList<>();
        Set<MealSlot> seen = EnumSet.noneOf(MealSlot.class);
        for (JournalDtos.MealInput input : inputs) {
            if (!seen.add(input.slot())) {
                throw new BusinessException(HttpStatus.BAD_REQUEST, "DUPLICATE_MEAL_SLOT",
                        "Mỗi khung bữa chỉ được khai báo 1 lần trong ngày: " + input.slot());
            }
            List<JournalStore.PreparedItem> items = new ArrayList<>();
            if (!"SKIPPED".equals(input.outcome()) && input.items() != null) {
                for (JournalDtos.JournalItemInput item : input.items()) {
                    items.add(snapshotItem(item));
                }
            }
            result.add(new JournalStore.PreparedMeal(input.slot(), input.outcome(), items));
        }
        return result;
    }

    private JournalStore.PreparedItem snapshotItem(JournalDtos.JournalItemInput input) {
        if (input.foodVersionId() != null) {
            JournalStore.FoodSnapshot fv = store.findFoodSnapshot(input.foodVersionId(), input.unit())
                    .orElseThrow(() -> new BusinessException(HttpStatus.BAD_REQUEST, "FOOD_VERSION_NOT_FOUND",
                            "Không tìm thấy phiên bản món ăn đã chọn"));
            BigDecimal kcal = CalorieEvaluator.scaleNutrient(fv.kcal(), input.quantity(), fv.toBaseUnit(), fv.baseQuantity());
            BigDecimal protein = CalorieEvaluator.scaleNutrient(fv.proteinG(), input.quantity(), fv.toBaseUnit(), fv.baseQuantity());
            BigDecimal carb = CalorieEvaluator.scaleNutrient(fv.carbG(), input.quantity(), fv.toBaseUnit(), fv.baseQuantity());
            BigDecimal fat = CalorieEvaluator.scaleNutrient(fv.fatG(), input.quantity(), fv.toBaseUnit(), fv.baseQuantity());
            BigDecimal sodium = CalorieEvaluator.scaleNutrient(fv.sodiumMg(), input.quantity(), fv.toBaseUnit(), fv.baseQuantity());
            return new JournalStore.PreparedItem(
                    fv.id(),
                    fv.name(),
                    input.quantity(),
                    input.unit().trim(),
                    kcal, protein, carb, fat, sodium
            );
        }
        return new JournalStore.PreparedItem(
                null,
                input.foodName().trim(),
                input.quantity(),
                input.unit().trim(),
                input.kcal(),
                input.proteinG(),
                input.carbG(),
                input.fatG(),
                input.sodiumMg()
        );
    }

    private JournalDtos.DailyJournalResponse buildJournalView(UUID patientId, LocalDate date) {
        JournalStore.JournalHeader header = store.findJournal(patientId, date).orElse(null);
        List<JournalStore.MealRow> mealRows = store.findMeals(patientId, date);
        List<JournalDtos.JournalItemView> allItems = store.findItems(patientId, date);
        List<JournalDtos.WaterEntryView> waterEntries = store.findWaterEntries(patientId, date);
        JournalStore.DailySummaryTotals totals = store.findSummaryTotals(patientId, date).orElse(null);
        JournalStore.AppliedDayTarget target = store.findAppliedPrescriptionTarget(patientId, date).orElse(null);
        JournalDtos.CalorieAssessmentView assessment = store.findLatestCalorieAssessment(patientId, date).orElse(null);
        List<JournalDtos.RevisionView> revisions = store.findRevisions(patientId, date);

        Map<MealSlot, List<JournalDtos.JournalItemView>> itemsBySlot = new EnumMap<>(MealSlot.class);
        for (JournalDtos.JournalItemView item : allItems) {
            itemsBySlot.computeIfAbsent(item.slot(), k -> new ArrayList<>()).add(item);
        }
        List<JournalDtos.MealView> meals = mealRows.stream()
                .map(m -> new JournalDtos.MealView(
                        m.slot(), m.outcome(), m.recordedAt(), itemsBySlot.getOrDefault(m.slot(), List.of())))
                .toList();

        Instant deadline = CalorieEvaluator.editDeadline(date);
        boolean editable = CalorieEvaluator.isWithinEditWindow(date, clock.instant());

        return new JournalDtos.DailyJournalResponse(
                patientId,
                date,
                header != null ? header.appliedDayId() : (target != null ? target.dayId() : null),
                header != null ? header.state() : "DRAFT",
                header != null ? header.submittedAt() : null,
                deadline,
                editable,
                totals != null ? totals.totalKcal() : null,
                target != null ? target.targetKcal() : null,
                totals != null ? totals.proteinG() : null,
                totals != null ? totals.carbG() : null,
                totals != null ? totals.fatG() : null,
                totals != null ? totals.sodiumMg() : null,
                totals != null ? totals.waterMl() : 0,
                computeMissingSlots(mealRows),
                meals,
                waterEntries,
                assessment,
                revisions
        );
    }

    private JsonNode snapshotSummary(UUID patientId, LocalDate date) {
        JournalStore.DailySummaryTotals totals = store.findSummaryTotals(patientId, date).orElse(null);
        ObjectNode node = mapper.createObjectNode();
        node.put("journalDate", date.toString());
        node.put("mealsRecorded", store.findMeals(patientId, date).size());
        if (totals != null) {
            if (totals.totalKcal() != null) node.put("totalKcal", totals.totalKcal());
            if (totals.proteinG() != null) node.put("proteinG", totals.proteinG());
            if (totals.carbG() != null) node.put("carbG", totals.carbG());
            if (totals.fatG() != null) node.put("fatG", totals.fatG());
            node.put("waterMl", totals.waterMl());
        }
        return node;
    }

    private List<MealSlot> computeMissingSlots(List<JournalStore.MealRow> meals) {
        Set<MealSlot> recorded = EnumSet.noneOf(MealSlot.class);
        for (JournalStore.MealRow m : meals) {
            recorded.add(m.slot());
        }
        return Arrays.stream(MealSlot.values()).filter(s -> !recorded.contains(s)).toList();
    }

    private String buildChatSummaryText(LocalDate date, JournalDtos.DailyJournalResponse view, boolean yellow) {
        String formattedDate = date.format(java.time.format.DateTimeFormatter.ofPattern("dd/MM/yyyy"));
        String kcalText = view.totalKcal() != null
                ? view.totalKcal().stripTrailingZeros().toPlainString() + " kcal"
                : "Chưa đủ dữ liệu kcal";
        String suffix = yellow ? " [Cảnh báo Vàng: lệch Calo > 15%]" : "";
        return "Nhật ký ngày " + formattedDate + ": " + view.meals().size() + "/6 bữa, "
                + kcalText + ", nước " + view.totalWaterMl() + " ml." + suffix;
    }

    private UUID requirePatientSelf(CurrentUser user) {
        if (user.role() != Role.PATIENT || user.patientId() == null) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Chỉ bệnh nhân mới được thao tác nhật ký cá nhân");
        }
        return user.patientId();
    }

    private UUID requireTrackingPatient(CurrentUser user) {
        UUID patientId = requirePatientSelf(user);
        JournalStore.ActiveAssignment assignment = store.findActiveAssignment(patientId).orElse(null);
        if (assignment == null || !"TRACKING".equals(assignment.status())) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "PORTAL_LIMITED",
                    "Chức năng này chỉ mở khi hồ sơ tiếp nhận đã được duyệt và phân công bác sĩ theo dõi.");
        }
        return patientId;
    }

    private UUID resolveTargetPatient(CurrentUser user, UUID requestedPatientId, boolean write) {
        if (user.role() == Role.PATIENT) {
            if (user.patientId() == null) {
                throw new BusinessException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Không tìm thấy hồ sơ bệnh nhân");
            }
            if (requestedPatientId != null && !requestedPatientId.equals(user.patientId())) {
                throw new BusinessException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Bạn không có quyền xem nhật ký bệnh nhân khác");
            }
            if (store.findActiveAssignment(user.patientId()).isEmpty()) {
                throw new BusinessException(HttpStatus.FORBIDDEN, "PORTAL_LIMITED",
                        "Chức năng này chỉ mở khi hồ sơ tiếp nhận đã được duyệt và phân công bác sĩ theo dõi.");
            }
            return user.patientId();
        }
        if (write) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Không có quyền chỉnh sửa trực tiếp nhật ký bệnh nhân");
        }
        if (requestedPatientId == null) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "PATIENT_ID_REQUIRED", "Cần truyền patientId khi bác sĩ tra cứu nhật ký");
        }
        if (user.role() == Role.DOCTOR) {
            if (user.clinicianId() == null || !store.isDoctorAssignedToPatient(user.clinicianId(), requestedPatientId)) {
                throw new BusinessException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Bạn không phụ trách bệnh nhân này");
            }
            return requestedPatientId;
        }
        if (user.role() == Role.HEAD_DOCTOR) {
            return requestedPatientId;
        }
        throw new BusinessException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Không có quyền truy cập nhật ký dinh dưỡng");
    }

    private record AlertOutcome(boolean yellowTriggered, UUID alertId) {
    }
}
