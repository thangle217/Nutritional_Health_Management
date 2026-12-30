BEGIN;
SET search_path = nutrition, public;

-- Fix early-stop prescription handling so unlogged today/future days are released
-- immediately, allowing a replacement prescription to be published on the freed dates.
CREATE OR REPLACE FUNCTION close_or_stop_prescription(
    p_prescription_id uuid,
    p_actor_id uuid,
    p_target_status text,
    p_reason text,
    p_actual_end_date date DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SET search_path = nutrition, pg_temp
AS $$
DECLARE
    v_plan prescription%ROWTYPE;
    v_today date := (clock_timestamp() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date;
    v_end date;
    v_final_status text := p_target_status;
    v_has_today_journal boolean;
BEGIN
    SELECT * INTO STRICT v_plan FROM prescription WHERE id = p_prescription_id;
    PERFORM 1 FROM patient WHERE id = v_plan.patient_id FOR UPDATE;
    SELECT * INTO STRICT v_plan FROM prescription WHERE id = p_prescription_id FOR UPDATE;

    IF NOT EXISTS (
        SELECT 1 FROM app_user u
        WHERE u.id = p_actor_id AND u.status = 'ACTIVE'
          AND (
              u.role = 'HEAD_DOCTOR'
              OR (u.role = 'DOCTOR' AND EXISTS (
                  SELECT 1 FROM assignment a
                  WHERE a.patient_id = v_plan.patient_id AND a.doctor_id = p_actor_id AND a.ended_at IS NULL
              ))
          )
    ) THEN
        RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Assigned doctor or HEAD_DOCTOR required';
    END IF;

    IF p_target_status NOT IN ('CLOSED','CANCELLED','STOPPED_EARLY')
       OR v_plan.status IN ('CLOSED','CANCELLED','STOPPED_EARLY') THEN
        RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Invalid target status or prescription already terminated';
    END IF;

    IF p_target_status IN ('CANCELLED','STOPPED_EARLY') AND NULLIF(btrim(p_reason), '') IS NULL THEN
        RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Reason required when cancelling or stopping early';
    END IF;

    SELECT EXISTS (
        SELECT 1 FROM daily_journal j
        WHERE j.patient_id = v_plan.patient_id
          AND j.journal_date = v_today
    ) INTO v_has_today_journal;

    IF p_target_status = 'CANCELLED' THEN
        IF v_plan.status <> 'DRAFT'
           AND v_today >= v_plan.period_start
           AND NOT (v_today = v_plan.period_start AND NOT v_has_today_journal) THEN
            RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Cannot cancel prescription after patient has started tracking; use STOPPED_EARLY';
        END IF;
        DELETE FROM applied_prescription_day ap
        USING prescription_day d, prescription_version v
        WHERE ap.day_id = d.id AND d.version_id = v.id AND v.prescription_id = v_plan.id;
        v_end := NULL;
    ELSIF p_target_status = 'STOPPED_EARLY' THEN
        IF v_plan.status NOT IN ('ISSUED','EXPIRED') THEN
            RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Only ISSUED or EXPIRED prescriptions can be stopped early';
        END IF;
        IF p_actual_end_date IS NOT NULL THEN
            v_end := p_actual_end_date;
            IF v_end < v_plan.period_start OR v_end > v_plan.period_end THEN
                RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'actual_end_date must fall within prescription period';
            END IF;
            DELETE FROM applied_prescription_day ap
            USING prescription_day d, prescription_version v
            WHERE ap.day_id = d.id AND d.version_id = v.id
              AND v.prescription_id = v_plan.id AND ap.plan_date > v_end;
        ELSIF v_today < v_plan.period_start
              OR (v_today = v_plan.period_start AND NOT v_has_today_journal) THEN
            v_final_status := 'CANCELLED';
            v_end := NULL;
            DELETE FROM applied_prescription_day ap
            USING prescription_day d, prescription_version v
            WHERE ap.day_id = d.id AND d.version_id = v.id
              AND v.prescription_id = v_plan.id;
        ELSIF v_today > v_plan.period_end THEN
            v_end := v_plan.period_end;
            DELETE FROM applied_prescription_day ap
            USING prescription_day d, prescription_version v
            WHERE ap.day_id = d.id AND d.version_id = v.id
              AND v.prescription_id = v_plan.id AND ap.plan_date > v_end;
        ELSIF NOT v_has_today_journal THEN
            v_end := v_today - 1;
            DELETE FROM applied_prescription_day ap
            USING prescription_day d, prescription_version v
            WHERE ap.day_id = d.id AND d.version_id = v.id
              AND v.prescription_id = v_plan.id AND ap.plan_date > v_end;
        ELSE
            v_end := v_today;
            DELETE FROM applied_prescription_day ap
            USING prescription_day d, prescription_version v
            WHERE ap.day_id = d.id AND d.version_id = v.id
              AND v.prescription_id = v_plan.id AND ap.plan_date > v_end;
        END IF;
    ELSE
        IF v_plan.status NOT IN ('ISSUED','EXPIRED') THEN
            RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Only ISSUED or EXPIRED prescriptions can be closed';
        END IF;
        v_end := COALESCE(p_actual_end_date, v_plan.period_end);
        IF v_end < v_plan.period_start THEN
            RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'actual_end_date must be >= period_start';
        END IF;
    END IF;

    UPDATE prescription
    SET status = v_final_status,
        closed_by = p_actor_id,
        closed_at = clock_timestamp(),
        close_reason = NULLIF(btrim(p_reason), ''),
        actual_end_date = v_end
    WHERE id = v_plan.id;

    INSERT INTO audit_event (actor_id, action, object_type, object_id, patient_id, reason)
    VALUES (p_actor_id, 'PRESCRIPTION_' || v_final_status, 'PRESCRIPTION', v_plan.id, v_plan.patient_id, NULLIF(btrim(p_reason), ''));
END;
$$;
REVOKE EXECUTE ON FUNCTION close_or_stop_prescription(uuid, uuid, text, text, date) FROM PUBLIC;

-- One-time cleanup: release stuck unlogged today/future days belonging to already stopped/cancelled prescriptions.
DELETE FROM applied_prescription_day ap
USING prescription_day d, prescription_version v, prescription p
WHERE ap.day_id = d.id
  AND d.version_id = v.id
  AND v.prescription_id = p.id
  AND p.status IN ('STOPPED_EARLY', 'CANCELLED')
  AND ap.plan_date >= (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
  AND NOT EXISTS (
      SELECT 1 FROM daily_journal j
      WHERE j.patient_id = ap.patient_id
        AND j.journal_date = ap.plan_date
  );

COMMIT;
