package com.nhom12.nutrition.journal;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.nhom12.nutrition.mealplan.MealSlot;
import java.math.BigDecimal;
import java.sql.Date;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

@Repository
public class JournalStore {

    private final JdbcTemplate jdbc;
    private final ObjectMapper mapper;

    public JournalStore(JdbcTemplate jdbc, ObjectMapper mapper) {
        this.jdbc = jdbc;
        this.mapper = mapper;
    }

    public boolean isDoctorAssignedToPatient(UUID clinicianId, UUID patientId) {
        return Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS(
                    SELECT 1 FROM nutrition.assignment
                    WHERE doctor_id = ? AND patient_id = ? AND ended_at IS NULL
                )
                """, Boolean.class, clinicianId, patientId));
    }

    public Optional<ActiveAssignment> findActiveAssignment(UUID patientId) {
        return one("""
                SELECT id, doctor_id, status FROM nutrition.assignment
                WHERE patient_id = ? AND ended_at IS NULL
                ORDER BY started_at DESC LIMIT 1
                """, (rs, row) -> new ActiveAssignment(
                rs.getObject("id", UUID.class),
                rs.getObject("doctor_id", UUID.class),
                rs.getString("status")), patientId);
    }

    public boolean isDateApprovedPaused(UUID patientId, LocalDate date) {
        return Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS(
                    SELECT 1 FROM nutrition.tracking_pause
                    WHERE patient_id = ?
                      AND status = 'APPROVED'
                      AND start_date <= ?
                      AND end_date >= ?
                )
                """, Boolean.class, patientId, Date.valueOf(date), Date.valueOf(date)));
    }

    public Optional<AppliedDayTarget> findAppliedPrescriptionTarget(UUID patientId, LocalDate date) {
        return one("""
                SELECT apd.day_id, pv.target_kcal
                FROM nutrition.applied_prescription_day apd
                JOIN nutrition.prescription_day pd ON pd.id = apd.day_id
                JOIN nutrition.prescription_version pv ON pv.id = pd.version_id
                WHERE apd.patient_id = ? AND apd.plan_date = ?
                """, (rs, row) -> new AppliedDayTarget(
                rs.getObject("day_id", UUID.class),
                rs.getBigDecimal("target_kcal")), patientId, Date.valueOf(date));
    }

    public Optional<FoodSnapshot> findFoodSnapshot(UUID foodVersionId, String unitName) {
        return one("""
                SELECT fv.id, fv.name, fv.base_unit, fv.base_quantity,
                       fv.kcal, fv.protein_g, fv.carb_g, fv.fat_g, fv.sodium_mg,
                       fuc.to_base_unit
                FROM nutrition.food_version fv
                LEFT JOIN nutrition.food_unit_conversion fuc
                       ON fuc.food_version_id = fv.id AND lower(fuc.unit_name) = lower(?)
                WHERE fv.id = ?
                """, (rs, row) -> new FoodSnapshot(
                rs.getObject("id", UUID.class),
                rs.getString("name"),
                rs.getString("base_unit"),
                rs.getBigDecimal("base_quantity"),
                rs.getBigDecimal("kcal"),
                rs.getBigDecimal("protein_g"),
                rs.getBigDecimal("carb_g"),
                rs.getBigDecimal("fat_g"),
                rs.getBigDecimal("sodium_mg"),
                rs.getBigDecimal("to_base_unit")), unitName, foodVersionId);
    }

    public Optional<JournalHeader> findJournal(UUID patientId, LocalDate date) {
        return one("""
                SELECT patient_id, journal_date, applied_day_id, state, submitted_at
                FROM nutrition.daily_journal
                WHERE patient_id = ? AND journal_date = ?
                """, (rs, row) -> new JournalHeader(
                rs.getObject("patient_id", UUID.class),
                rs.getDate("journal_date").toLocalDate(),
                rs.getObject("applied_day_id", UUID.class),
                rs.getString("state"),
                instant(rs, "submitted_at")), patientId, Date.valueOf(date));
    }

    public void ensureJournalExists(UUID patientId, LocalDate date, UUID appliedDayId) {
        jdbc.update("""
                INSERT INTO nutrition.daily_journal (patient_id, journal_date, applied_day_id, state)
                VALUES (?, ?, ?, 'DRAFT')
                ON CONFLICT (patient_id, journal_date) DO UPDATE
                SET applied_day_id = COALESCE(nutrition.daily_journal.applied_day_id, EXCLUDED.applied_day_id)
                """, patientId, Date.valueOf(date), appliedDayId);
    }

    public void replaceMealsAndItems(UUID patientId, LocalDate date, List<PreparedMeal> meals) {
        jdbc.update("DELETE FROM nutrition.journal_item WHERE patient_id = ? AND journal_date = ?",
                patientId, Date.valueOf(date));
        jdbc.update("DELETE FROM nutrition.journal_meal WHERE patient_id = ? AND journal_date = ?",
                patientId, Date.valueOf(date));
        for (PreparedMeal meal : meals) {
            jdbc.update("""
                    INSERT INTO nutrition.journal_meal (patient_id, journal_date, slot, outcome)
                    VALUES (?, ?, ?::nutrition.meal_slot, ?)
                    """, patientId, Date.valueOf(date), meal.slot().name(), meal.outcome());
            for (PreparedItem item : meal.items()) {
                jdbc.update("""
                        INSERT INTO nutrition.journal_item
                            (id, patient_id, journal_date, slot, food_version_id, food_name,
                             quantity, unit, kcal, protein_g, carb_g, fat_g, sodium_mg)
                        VALUES (?, ?, ?, ?::nutrition.meal_slot, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """, UUID.randomUUID(), patientId, Date.valueOf(date), meal.slot().name(),
                        item.foodVersionId(), item.foodName(), item.quantity(), item.unit(),
                        item.kcal(), item.proteinG(), item.carbG(), item.fatG(), item.sodiumMg());
            }
        }
    }

    public void replaceWaterEntries(UUID patientId, LocalDate date, List<Integer> waterMlList) {
        jdbc.update("DELETE FROM nutrition.journal_water WHERE patient_id = ? AND journal_date = ?",
                patientId, Date.valueOf(date));
        for (Integer qty : waterMlList) {
            jdbc.update("""
                    INSERT INTO nutrition.journal_water (id, patient_id, journal_date, quantity_ml)
                    VALUES (?, ?, ?, ?)
                    """, UUID.randomUUID(), patientId, Date.valueOf(date), qty);
        }
    }

    public void markSubmitted(UUID patientId, LocalDate date, Instant submittedAt) {
        jdbc.update("""
                UPDATE nutrition.daily_journal
                SET state = 'SUBMITTED', submitted_at = COALESCE(submitted_at, ?)
                WHERE patient_id = ? AND journal_date = ?
                """, Timestamp.from(submittedAt), patientId, Date.valueOf(date));
    }

    public void insertRevision(UUID patientId, LocalDate date, UUID editorId, String reason,
                               JsonNode beforeSummary, JsonNode afterSummary) {
        jdbc.update("""
                INSERT INTO nutrition.journal_revision
                    (id, patient_id, journal_date, editor_id, reason, before_summary, after_summary)
                VALUES (?, ?, ?, ?, ?, ?::jsonb, ?::jsonb)
                """, UUID.randomUUID(), patientId, Date.valueOf(date), editorId, reason,
                toJson(beforeSummary), toJson(afterSummary));
    }

    public void recordPatientInteraction(UUID patientId) {
        jdbc.update("""
                INSERT INTO nutrition.patient_interaction (patient_id, kind)
                VALUES (?, 'DATA_ENTRY')
                """, patientId);
    }

    public List<MealRow> findMeals(UUID patientId, LocalDate date) {
        return jdbc.query("""
                SELECT slot, outcome, recorded_at
                FROM nutrition.journal_meal
                WHERE patient_id = ? AND journal_date = ?
                ORDER BY slot
                """, (rs, row) -> new MealRow(
                MealSlot.valueOf(rs.getString("slot")),
                rs.getString("outcome"),
                instant(rs, "recorded_at")), patientId, Date.valueOf(date));
    }

    public List<JournalDtos.JournalItemView> findItems(UUID patientId, LocalDate date) {
        return jdbc.query("""
                SELECT id, slot, food_version_id, food_name, quantity, unit,
                       kcal, protein_g, carb_g, fat_g, sodium_mg
                FROM nutrition.journal_item
                WHERE patient_id = ? AND journal_date = ?
                ORDER BY slot, id
                """, (rs, row) -> new JournalDtos.JournalItemView(
                rs.getObject("id", UUID.class),
                MealSlot.valueOf(rs.getString("slot")),
                rs.getObject("food_version_id", UUID.class),
                rs.getString("food_name"),
                rs.getBigDecimal("quantity"),
                rs.getString("unit"),
                rs.getBigDecimal("kcal"),
                rs.getBigDecimal("protein_g"),
                rs.getBigDecimal("carb_g"),
                rs.getBigDecimal("fat_g"),
                rs.getBigDecimal("sodium_mg")), patientId, Date.valueOf(date));
    }

    public List<JournalDtos.WaterEntryView> findWaterEntries(UUID patientId, LocalDate date) {
        return jdbc.query("""
                SELECT id, quantity_ml, recorded_at
                FROM nutrition.journal_water
                WHERE patient_id = ? AND journal_date = ?
                ORDER BY recorded_at
                """, (rs, row) -> new JournalDtos.WaterEntryView(
                rs.getObject("id", UUID.class),
                rs.getInt("quantity_ml"),
                instant(rs, "recorded_at")), patientId, Date.valueOf(date));
    }

    public List<JournalDtos.RevisionView> findRevisions(UUID patientId, LocalDate date) {
        return jdbc.query("""
                SELECT id, editor_id, changed_at, reason, before_summary, after_summary
                FROM nutrition.journal_revision
                WHERE patient_id = ? AND journal_date = ?
                ORDER BY changed_at DESC
                """, (rs, row) -> new JournalDtos.RevisionView(
                rs.getObject("id", UUID.class),
                rs.getObject("editor_id", UUID.class),
                instant(rs, "changed_at"),
                rs.getString("reason"),
                parseJson(rs.getString("before_summary")),
                parseJson(rs.getString("after_summary"))), patientId, Date.valueOf(date));
    }

    public Optional<DailySummaryTotals> findSummaryTotals(UUID patientId, LocalDate date) {
        return one("""
                SELECT total_kcal, protein_g, carb_g, fat_g, sodium_mg, COALESCE(water_ml, 0) AS water_ml
                FROM nutrition.daily_nutrition_summary
                WHERE patient_id = ? AND journal_date = ?
                """, (rs, row) -> new DailySummaryTotals(
                rs.getBigDecimal("total_kcal"),
                rs.getBigDecimal("protein_g"),
                rs.getBigDecimal("carb_g"),
                rs.getBigDecimal("fat_g"),
                rs.getBigDecimal("sodium_mg"),
                rs.getInt("water_ml")), patientId, Date.valueOf(date));
    }

    public Optional<JournalDtos.CalorieAssessmentView> findLatestCalorieAssessment(UUID patientId, LocalDate date) {
        return one("""
                SELECT id, state, actual_kcal, target_kcal, deviation_percent, reason, assessed_at
                FROM nutrition.calorie_assessment
                WHERE patient_id = ? AND journal_date = ?
                ORDER BY assessed_at DESC, id DESC LIMIT 1
                """, (rs, row) -> new JournalDtos.CalorieAssessmentView(
                rs.getObject("id", UUID.class),
                rs.getString("state"),
                rs.getBigDecimal("actual_kcal"),
                rs.getBigDecimal("target_kcal"),
                rs.getBigDecimal("deviation_percent"),
                rs.getString("reason"),
                instant(rs, "assessed_at")), patientId, Date.valueOf(date));
    }

    public UUID insertCalorieAssessment(UUID patientId, LocalDate date, String state,
                                        BigDecimal actualKcal, BigDecimal targetKcal, String reason) {
        UUID id = UUID.randomUUID();
        jdbc.update("""
                INSERT INTO nutrition.calorie_assessment
                    (id, patient_id, journal_date, state, actual_kcal, target_kcal, reason)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """, id, patientId, Date.valueOf(date), state, actualKcal, targetKcal, reason);
        return id;
    }

    public UUID upsertYellowAlert(UUID patientId, UUID assignmentId, LocalDate date,
                                  UUID calorieAssessmentId, UUID actorId, Instant now) {
        Optional<UUID> existing = one("""
                SELECT id FROM nutrition.alert
                WHERE patient_id = ? AND journal_date = ? AND type = 'YELLOW_CALORIE'
                """, (rs, row) -> rs.getObject("id", UUID.class), patientId, Date.valueOf(date));
        if (existing.isPresent()) {
            UUID alertId = existing.get();
            jdbc.update("""
                    UPDATE nutrition.alert
                    SET calorie_assessment_id = ?, occurred_at = ?
                    WHERE id = ?
                    """, calorieAssessmentId, Timestamp.from(now), alertId);
            insertAlertEvent(alertId, actorId, "REASSESSED", "{\"calorieAssessmentId\":\"" + calorieAssessmentId + "\"}");
            return alertId;
        }
        UUID alertId = UUID.randomUUID();
        jdbc.update("""
                INSERT INTO nutrition.alert
                    (id, patient_id, assignment_id, type, calorie_assessment_id, journal_date, occurred_at, status)
                VALUES (?, ?, ?, 'YELLOW_CALORIE', ?, ?, ?, 'OPEN')
                """, alertId, patientId, assignmentId, calorieAssessmentId, Date.valueOf(date), Timestamp.from(now));
        insertAlertEvent(alertId, actorId, "CREATED", "{\"calorieAssessmentId\":\"" + calorieAssessmentId + "\"}");
        return alertId;
    }

    public void insertAlertEvent(UUID alertId, UUID actorId, String kind, String payloadJson) {
        jdbc.update("""
                INSERT INTO nutrition.alert_event (id, alert_id, actor_id, kind, payload)
                VALUES (?, ?, ?, ?, ?::jsonb)
                """, UUID.randomUUID(), alertId, actorId, kind, payloadJson);
    }

    public boolean createSubmittedFollowUpAndChatCard(UUID patientId, UUID assignmentId, UUID doctorId,
                                                      LocalDate date, String summaryText) {
        String dedupeKey = "JOURNAL_SUBMITTED:" + patientId + ":" + date;
        UUID eventId = UUID.randomUUID();
        int inserted = jdbc.update("""
                INSERT INTO nutrition.follow_up_event
                    (id, patient_id, assignment_id, event_date, event_type, dedupe_key)
                VALUES (?, ?, ?, ?, 'JOURNAL_SUBMITTED', ?)
                ON CONFLICT (dedupe_key) DO NOTHING
                """, eventId, patientId, assignmentId, Date.valueOf(date), dedupeKey);
        if (inserted == 0) {
            return false;
        }
        if (assignmentId != null) {
            Optional<UUID> convId = one("SELECT id FROM nutrition.conversation WHERE assignment_id = ?",
                    (rs, row) -> rs.getObject("id", UUID.class), assignmentId);
            if (convId.isPresent()) {
                jdbc.update("""
                        INSERT INTO nutrition.message (id, conversation_id, body, follow_up_event_id)
                        VALUES (?, ?, ?, ?)
                        ON CONFLICT (follow_up_event_id) DO NOTHING
                        """, UUID.randomUUID(), convId.get(), summaryText, eventId);
            }
        }
        if (doctorId != null) {
            jdbc.update("""
                    INSERT INTO nutrition.notification
                        (id, recipient_id, channel, event_key, follow_up_event_id, status)
                    VALUES (?, ?, 'IN_APP', ?, ?, 'QUEUED')
                    ON CONFLICT (recipient_id, channel, event_key) DO NOTHING
                    """, UUID.randomUUID(), doctorId, dedupeKey, eventId);
        }
        return true;
    }

    public void queueDoctorAlertNotification(UUID doctorId, UUID alertId, String eventKey) {
        if (doctorId == null) {
            return;
        }
        jdbc.update("""
                INSERT INTO nutrition.notification
                    (id, recipient_id, channel, event_key, alert_id, status)
                VALUES (?, ?, 'IN_APP', ?, ?, 'QUEUED')
                ON CONFLICT (recipient_id, channel, event_key) DO NOTHING
                """, UUID.randomUUID(), doctorId, eventKey, alertId);
    }

    public UUID insertCorrectionRequest(UUID patientId, LocalDate date, String reason, JsonNode proposedChange) {
        UUID id = UUID.randomUUID();
        jdbc.update("""
                INSERT INTO nutrition.journal_correction_request
                    (id, patient_id, journal_date, patient_reason, proposed_change, status)
                VALUES (?, ?, ?, ?, ?::jsonb, 'OPEN')
                """, id, patientId, Date.valueOf(date), reason, toJson(proposedChange));
        return id;
    }

    public Optional<JournalDtos.CorrectionRequestView> findCorrectionRequestById(UUID id) {
        return one("""
                SELECT r.id, r.patient_id, u.full_name AS patient_name, r.journal_date,
                       r.patient_reason, r.proposed_change, r.created_at, r.status,
                       r.reviewed_by, r.reviewed_at, r.response
                FROM nutrition.journal_correction_request r
                JOIN nutrition.app_user u ON u.id = r.patient_id
                WHERE r.id = ?
                """, this::mapCorrectionRequest, id);
    }

    public List<JournalDtos.CorrectionRequestView> listCorrectionRequestsForPatient(UUID patientId) {
        return jdbc.query("""
                SELECT r.id, r.patient_id, u.full_name AS patient_name, r.journal_date,
                       r.patient_reason, r.proposed_change, r.created_at, r.status,
                       r.reviewed_by, r.reviewed_at, r.response
                FROM nutrition.journal_correction_request r
                JOIN nutrition.app_user u ON u.id = r.patient_id
                WHERE r.patient_id = ?
                ORDER BY r.created_at DESC
                """, this::mapCorrectionRequest, patientId);
    }

    public List<JournalDtos.CorrectionRequestView> listCorrectionRequestsForDoctor(UUID clinicianId) {
        return jdbc.query("""
                SELECT r.id, r.patient_id, u.full_name AS patient_name, r.journal_date,
                       r.patient_reason, r.proposed_change, r.created_at, r.status,
                       r.reviewed_by, r.reviewed_at, r.response
                FROM nutrition.journal_correction_request r
                JOIN nutrition.app_user u ON u.id = r.patient_id
                JOIN nutrition.assignment a ON a.patient_id = r.patient_id AND a.ended_at IS NULL AND a.doctor_id = ?
                ORDER BY CASE WHEN r.status = 'OPEN' THEN 0 ELSE 1 END, r.created_at DESC
                """, this::mapCorrectionRequest, clinicianId);
    }

    public List<JournalDtos.CorrectionRequestView> listAllCorrectionRequests() {
        return jdbc.query("""
                SELECT r.id, r.patient_id, u.full_name AS patient_name, r.journal_date,
                       r.patient_reason, r.proposed_change, r.created_at, r.status,
                       r.reviewed_by, r.reviewed_at, r.response
                FROM nutrition.journal_correction_request r
                JOIN nutrition.app_user u ON u.id = r.patient_id
                ORDER BY CASE WHEN r.status = 'OPEN' THEN 0 ELSE 1 END, r.created_at DESC
                """, this::mapCorrectionRequest);
    }

    public void reviewCorrectionRequest(UUID id, String status, UUID clinicianId, String response, Instant now) {
        jdbc.update("""
                UPDATE nutrition.journal_correction_request
                SET status = ?, reviewed_by = ?, reviewed_at = ?, response = ?
                WHERE id = ?
                """, status, clinicianId, Timestamp.from(now), response, id);
    }

    public int countRequiredVitalsOnDate(UUID patientId, LocalDate date) {
        Integer count = jdbc.queryForObject("""
                SELECT count(*) FROM nutrition.required_measurement_day
                WHERE patient_id = ? AND required_date = ?
                """, Integer.class, patientId, Date.valueOf(date));
        return count == null ? 0 : count;
    }

    public List<JournalHeader> findJournalHeadersBetween(UUID patientId, LocalDate from, LocalDate to) {
        return jdbc.query("""
                SELECT patient_id, journal_date, applied_day_id, state, submitted_at
                FROM nutrition.daily_journal
                WHERE patient_id = ? AND journal_date BETWEEN ? AND ?
                ORDER BY journal_date DESC
                """, (rs, row) -> new JournalHeader(
                rs.getObject("patient_id", UUID.class),
                rs.getDate("journal_date").toLocalDate(),
                rs.getObject("applied_day_id", UUID.class),
                rs.getString("state"),
                instant(rs, "submitted_at")), patientId, Date.valueOf(from), Date.valueOf(to));
    }

    public List<MealRangeRow> findMealsBetween(UUID patientId, LocalDate from, LocalDate to) {
        return jdbc.query("""
                SELECT journal_date, slot, outcome, recorded_at
                FROM nutrition.journal_meal
                WHERE patient_id = ? AND journal_date BETWEEN ? AND ?
                ORDER BY journal_date DESC, slot
                """, (rs, row) -> new MealRangeRow(
                rs.getDate("journal_date").toLocalDate(),
                MealSlot.valueOf(rs.getString("slot")),
                rs.getString("outcome"),
                instant(rs, "recorded_at")), patientId, Date.valueOf(from), Date.valueOf(to));
    }

    public List<ItemRangeRow> findItemsBetween(UUID patientId, LocalDate from, LocalDate to) {
        return jdbc.query("""
                SELECT journal_date, id, slot, food_version_id, food_name, quantity, unit,
                       kcal, protein_g, carb_g, fat_g, sodium_mg
                FROM nutrition.journal_item
                WHERE patient_id = ? AND journal_date BETWEEN ? AND ?
                ORDER BY journal_date DESC, slot, id
                """, (rs, row) -> new ItemRangeRow(
                rs.getDate("journal_date").toLocalDate(),
                new JournalDtos.JournalItemView(
                        rs.getObject("id", UUID.class),
                        MealSlot.valueOf(rs.getString("slot")),
                        rs.getObject("food_version_id", UUID.class),
                        rs.getString("food_name"),
                        rs.getBigDecimal("quantity"),
                        rs.getString("unit"),
                        rs.getBigDecimal("kcal"),
                        rs.getBigDecimal("protein_g"),
                        rs.getBigDecimal("carb_g"),
                        rs.getBigDecimal("fat_g"),
                        rs.getBigDecimal("sodium_mg"))), patientId, Date.valueOf(from), Date.valueOf(to));
    }

    public Map<LocalDate, DailySummaryTotals> findSummaryTotalsBetween(UUID patientId, LocalDate from, LocalDate to) {
        Map<LocalDate, DailySummaryTotals> result = new LinkedHashMap<>();
        jdbc.query("""
                SELECT journal_date, total_kcal, protein_g, carb_g, fat_g, sodium_mg, COALESCE(water_ml, 0) AS water_ml
                FROM nutrition.daily_nutrition_summary
                WHERE patient_id = ? AND journal_date BETWEEN ? AND ?
                """, (ResultSet rs) -> {
            result.put(rs.getDate("journal_date").toLocalDate(), new DailySummaryTotals(
                    rs.getBigDecimal("total_kcal"),
                    rs.getBigDecimal("protein_g"),
                    rs.getBigDecimal("carb_g"),
                    rs.getBigDecimal("fat_g"),
                    rs.getBigDecimal("sodium_mg"),
                    rs.getInt("water_ml")));
        }, patientId, Date.valueOf(from), Date.valueOf(to));
        return result;
    }

    public Map<LocalDate, BigDecimal> findAppliedTargetsBetween(UUID patientId, LocalDate from, LocalDate to) {
        Map<LocalDate, BigDecimal> result = new LinkedHashMap<>();
        jdbc.query("""
                SELECT apd.plan_date, pv.target_kcal
                FROM nutrition.applied_prescription_day apd
                JOIN nutrition.prescription_day pd ON pd.id = apd.day_id
                JOIN nutrition.prescription_version pv ON pv.id = pd.version_id
                WHERE apd.patient_id = ? AND apd.plan_date BETWEEN ? AND ?
                """, (ResultSet rs) -> {
            result.put(rs.getDate("plan_date").toLocalDate(), rs.getBigDecimal("target_kcal"));
        }, patientId, Date.valueOf(from), Date.valueOf(to));
        return result;
    }

    public Map<LocalDate, JournalDtos.CalorieAssessmentView> findLatestAssessmentsBetween(
            UUID patientId, LocalDate from, LocalDate to) {
        Map<LocalDate, JournalDtos.CalorieAssessmentView> result = new LinkedHashMap<>();
        jdbc.query("""
                SELECT DISTINCT ON (journal_date)
                       journal_date, id, state, actual_kcal, target_kcal, deviation_percent, reason, assessed_at
                FROM nutrition.calorie_assessment
                WHERE patient_id = ? AND journal_date BETWEEN ? AND ?
                ORDER BY journal_date DESC, assessed_at DESC, id DESC
                """, (ResultSet rs) -> {
            result.put(rs.getDate("journal_date").toLocalDate(), new JournalDtos.CalorieAssessmentView(
                    rs.getObject("id", UUID.class),
                    rs.getString("state"),
                    rs.getBigDecimal("actual_kcal"),
                    rs.getBigDecimal("target_kcal"),
                    rs.getBigDecimal("deviation_percent"),
                    rs.getString("reason"),
                    instant(rs, "assessed_at")));
        }, patientId, Date.valueOf(from), Date.valueOf(to));
        return result;
    }

    private JournalDtos.CorrectionRequestView mapCorrectionRequest(ResultSet rs, int row) throws SQLException {
        return new JournalDtos.CorrectionRequestView(
                rs.getObject("id", UUID.class),
                rs.getObject("patient_id", UUID.class),
                rs.getString("patient_name"),
                rs.getDate("journal_date").toLocalDate(),
                rs.getString("patient_reason"),
                parseJson(rs.getString("proposed_change")),
                instant(rs, "created_at"),
                rs.getString("status"),
                rs.getObject("reviewed_by", UUID.class),
                instant(rs, "reviewed_at"),
                rs.getString("response")
        );
    }

    private String toJson(JsonNode node) {
        try {
            return mapper.writeValueAsString(node == null ? mapper.createObjectNode() : node);
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("Không thể tuần tự hóa JSON", ex);
        }
    }

    private JsonNode parseJson(String raw) {
        try {
            return raw == null ? mapper.createObjectNode() : mapper.readTree(raw);
        } catch (JsonProcessingException ex) {
            return mapper.createObjectNode();
        }
    }

    private static Instant instant(ResultSet rs, String col) throws SQLException {
        Timestamp ts = rs.getTimestamp(col);
        return ts == null ? null : ts.toInstant();
    }

    private <T> Optional<T> one(String sql, RowMapper<T> mapper, Object... args) {
        return jdbc.query(sql, mapper, args).stream().findFirst();
    }

    public record ActiveAssignment(UUID id, UUID doctorId, String status) {
    }

    public record AppliedDayTarget(UUID dayId, BigDecimal targetKcal) {
    }

    public record FoodSnapshot(
            UUID id,
            String name,
            String baseUnit,
            BigDecimal baseQuantity,
            BigDecimal kcal,
            BigDecimal proteinG,
            BigDecimal carbG,
            BigDecimal fatG,
            BigDecimal sodiumMg,
            BigDecimal toBaseUnit
    ) {
    }

    public record JournalHeader(UUID patientId, LocalDate journalDate, UUID appliedDayId, String state, Instant submittedAt) {
    }

    public record MealRow(MealSlot slot, String outcome, Instant recordedAt) {
    }

    public record MealRangeRow(LocalDate journalDate, MealSlot slot, String outcome, Instant recordedAt) {
    }

    public record ItemRangeRow(LocalDate journalDate, JournalDtos.JournalItemView item) {
    }

    public record DailySummaryTotals(
            BigDecimal totalKcal,
            BigDecimal proteinG,
            BigDecimal carbG,
            BigDecimal fatG,
            BigDecimal sodiumMg,
            int waterMl
    ) {
    }

    public record PreparedMeal(MealSlot slot, String outcome, List<PreparedItem> items) {
    }

    public record PreparedItem(
            UUID foodVersionId,
            String foodName,
            BigDecimal quantity,
            String unit,
            BigDecimal kcal,
            BigDecimal proteinG,
            BigDecimal carbG,
            BigDecimal fatG,
            BigDecimal sodiumMg
    ) {
    }
}
