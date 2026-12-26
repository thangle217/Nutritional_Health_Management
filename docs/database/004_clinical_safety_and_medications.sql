BEGIN;
SET search_path = nutrition, public;

-- 1. Allow ACTIVE HEAD_DOCTOR to publish prescriptions for patients with an active TRACKING assignment
CREATE OR REPLACE FUNCTION publish_prescription(p_version_id uuid, p_actor_id uuid)
RETURNS void
LANGUAGE plpgsql
SET search_path = nutrition, pg_temp
AS $$
DECLARE
    v_version prescription_version%ROWTYPE;
    v_plan prescription%ROWTYPE;
    v_today date := (clock_timestamp() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date;
BEGIN
    SELECT * INTO STRICT v_version FROM prescription_version WHERE id = p_version_id;
    PERFORM 1 FROM patient WHERE id = v_version.patient_id FOR UPDATE;
    SELECT * INTO STRICT v_version FROM prescription_version WHERE id = p_version_id FOR UPDATE;
    SELECT * INTO STRICT v_plan FROM prescription WHERE id = v_version.prescription_id FOR UPDATE;

    IF NOT EXISTS (
        SELECT 1 FROM assignment a
        JOIN app_user u ON u.id = p_actor_id AND u.status = 'ACTIVE'
        WHERE a.patient_id = v_plan.patient_id AND a.status = 'TRACKING'
          AND (
              (u.role IN ('DOCTOR', 'HEAD_DOCTOR') AND a.doctor_id = p_actor_id)
              OR u.role = 'HEAD_DOCTOR'
          )
    ) THEN
        RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Current tracking doctor or active head doctor required';
    END IF;

    IF v_plan.status NOT IN ('DRAFT','ISSUED') OR v_version.status <> 'DRAFT'
       OR v_version.effective_on < v_today OR v_version.effective_on < v_plan.period_start
       OR v_version.through_date > v_plan.period_end
       OR (v_version.version_no = 1 AND (v_version.effective_on <> v_plan.period_start
           OR v_version.through_date <> v_plan.period_end))
       OR (v_version.version_no > 1 AND (v_plan.status <> 'ISSUED' OR v_version.effective_on <= v_today))
       OR EXISTS (
           SELECT 1 FROM prescription_version
           WHERE prescription_id = v_plan.id AND status = 'PUBLISHED'
             AND version_no >= v_version.version_no
       ) THEN
        RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Invalid effective range or version state';
    END IF;

    IF EXISTS (
        SELECT 1 FROM prescription_day d
        WHERE d.version_id = p_version_id
          AND (d.plan_date NOT BETWEEN v_version.effective_on AND v_version.through_date
               OR NOT EXISTS (SELECT 1 FROM prescription_item i WHERE i.day_id = d.id))
    ) OR (
        SELECT count(*) FROM prescription_day WHERE version_id = p_version_id
    ) <> (v_version.through_date - v_version.effective_on + 1) THEN
        RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Each day of the selected period must contain meal items';
    END IF;

    IF EXISTS (
        SELECT 1 FROM daily_journal j JOIN prescription_day d
          ON d.patient_id = j.patient_id AND d.plan_date = j.journal_date
        WHERE d.version_id = p_version_id
    ) THEN
        RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Cannot change a day that already has a journal';
    END IF;

    PERFORM f.id
    FROM food f
    WHERE EXISTS (
        SELECT 1 FROM food_version fv JOIN prescription_item i ON fv.id = i.food_version_id
        JOIN prescription_day d ON d.id = i.day_id
        WHERE fv.food_id = f.id AND d.version_id = p_version_id
    )
    ORDER BY f.id FOR UPDATE OF f;

    IF EXISTS (
        SELECT 1 FROM prescription_day d JOIN prescription_item i ON i.day_id = d.id
        JOIN food_version fv ON fv.id = i.food_version_id JOIN food f ON f.id = fv.food_id
        WHERE d.version_id = p_version_id
          AND (f.status NOT IN ('AVAILABLE','RESTRICTED') OR fv.status <> 'PUBLISHED'
               OR (i.unit <> fv.base_unit AND NOT EXISTS (
                   SELECT 1 FROM food_unit_conversion c
                   WHERE c.food_version_id = fv.id AND c.unit_name = i.unit)))
    ) THEN
        RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Unavailable food, obsolete catalog version or invalid unit';
    END IF;

    IF EXISTS (
        SELECT 1 FROM prescription_day d JOIN prescription_item i ON i.day_id = d.id
        JOIN food_allergen fa ON fa.food_version_id = i.food_version_id
        JOIN health_declaration h ON h.allergen_id = fa.allergen_id
        WHERE d.version_id = p_version_id AND h.patient_id = v_plan.patient_id
          AND (h.status IN ('PENDING','NEEDS_INFORMATION') OR
               (h.status = 'CONFIRMED' AND h.severity IN ('CRITICAL','UNKNOWN')) OR
               (h.status = 'CONFIRMED' AND h.severity = 'NON_CRITICAL'
                AND (i.warning_code IS DISTINCT FROM 'ALLERGY_REVIEW' OR i.override_by IS DISTINCT FROM p_actor_id)))
    ) THEN
        RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Allergy conflict requires review or blocks publication';
    END IF;

    IF EXISTS (
        SELECT 1 FROM prescription_day d JOIN prescription_item i ON i.day_id = d.id
        JOIN food_version fv ON fv.id = i.food_version_id JOIN food f ON f.id = fv.food_id
        WHERE d.version_id = p_version_id AND
          (
            (f.status = 'RESTRICTED' AND NOT EXISTS (
                SELECT 1 FROM food_restriction r WHERE r.food_version_id = fv.id
            ))
            OR EXISTS (
                SELECT 1 FROM food_restriction r
                WHERE r.food_version_id = fv.id
                  AND (r.condition_id IS NULL OR EXISTS (
                      SELECT 1 FROM health_declaration h
                      WHERE h.patient_id = v_plan.patient_id AND h.condition_id = r.condition_id
                        AND h.status = 'CONFIRMED'
                  ))
                  AND (NOT r.override_allowed OR i.warning_code IS NULL
                       OR i.override_by IS DISTINCT FROM p_actor_id)
            )
          )
    ) THEN
        RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Food restriction prohibits publication or requires a signed note';
    END IF;

    IF EXISTS (
        SELECT 1 FROM applied_prescription_day ap
        JOIN prescription_day old_day ON old_day.id = ap.day_id
        JOIN prescription_version old_version ON old_version.id = old_day.version_id
        JOIN prescription_day new_day ON new_day.patient_id = ap.patient_id AND new_day.plan_date = ap.plan_date
        WHERE new_day.version_id = p_version_id AND old_version.prescription_id <> v_plan.id
    ) THEN
        RAISE EXCEPTION USING ERRCODE = '23505', MESSAGE = 'A different prescription already applies on this day';
    END IF;

    UPDATE prescription_version
    SET status = 'PUBLISHED', published_by = p_actor_id, published_at = clock_timestamp()
    WHERE id = p_version_id;
    INSERT INTO applied_prescription_day (patient_id, plan_date, day_id)
    SELECT patient_id, plan_date, id FROM prescription_day WHERE version_id = p_version_id
    ON CONFLICT (patient_id, plan_date) DO UPDATE SET day_id = EXCLUDED.day_id;
    UPDATE prescription SET status = 'ISSUED' WHERE id = v_plan.id;
    INSERT INTO audit_event (actor_id, action, object_type, object_id, patient_id)
    VALUES (p_actor_id, 'PRESCRIPTION_VERSION_PUBLISHED', 'PRESCRIPTION_VERSION', p_version_id, v_plan.patient_id);
END;
$$;
REVOKE EXECUTE ON FUNCTION publish_prescription(uuid, uuid) FROM PUBLIC;

-- 2. Default glucose threshold rules for POST_MEAL_2H and RANDOM
INSERT INTO threshold_rule (id, code, version_no, kind, unit, context_code, patient_id, condition_id, condition_priority,
                            status, effective_from, approved_by, approved_at)
VALUES
    ('60000000-0000-4000-8000-000000000003', 'GLUCOSE_GLOBAL_POST_MEAL_2H', 1, 'GLUCOSE', 'MMOL_L', 'POST_MEAL_2H', NULL, NULL, NULL,
     'APPROVED', now() - interval '30 days', '10000000-0000-4000-8000-000000000002', now() - interval '30 days'),
    ('60000000-0000-4000-8000-000000000004', 'GLUCOSE_GLOBAL_RANDOM', 1, 'GLUCOSE', 'MMOL_L', 'RANDOM', NULL, NULL, NULL,
     'APPROVED', now() - interval '30 days', '10000000-0000-4000-8000-000000000002', now() - interval '30 days')
ON CONFLICT (code, version_no) DO NOTHING;

INSERT INTO threshold_clause (id, rule_id, operand, comparison, limit_value)
VALUES
    ('61000000-0000-4000-8000-000000000005', '60000000-0000-4000-8000-000000000003', 'GLUCOSE', 'GE', 10.000),
    ('61000000-0000-4000-8000-000000000006', '60000000-0000-4000-8000-000000000003', 'GLUCOSE', 'LT', 3.900),
    ('61000000-0000-4000-8000-000000000007', '60000000-0000-4000-8000-000000000004', 'GLUCOSE', 'GE', 11.100),
    ('61000000-0000-4000-8000-000000000008', '60000000-0000-4000-8000-000000000004', 'GLUCOSE', 'LT', 3.900)
ON CONFLICT (rule_id, operand, comparison) DO NOTHING;

-- 3. Medications & Drug-Food Interactions
CREATE TABLE IF NOT EXISTS medication_catalog (
    id uuid PRIMARY KEY,
    name text NOT NULL UNIQUE,
    drug_class text NOT NULL,
    active boolean NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS patient_medication (
    id uuid PRIMARY KEY,
    patient_id uuid NOT NULL REFERENCES patient(id) ON DELETE CASCADE,
    medication_id uuid REFERENCES medication_catalog(id),
    medication_name text NOT NULL,
    dosage text,
    schedule_note text,
    active boolean NOT NULL DEFAULT true,
    recorded_by uuid NOT NULL REFERENCES app_user(id),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_patient_medication_patient_active
    ON patient_medication (patient_id, active);

CREATE TABLE IF NOT EXISTS drug_food_interaction (
    id uuid PRIMARY KEY,
    medication_id uuid NOT NULL REFERENCES medication_catalog(id) ON DELETE CASCADE,
    food_group_id uuid REFERENCES food_group(id),
    food_keyword text,
    severity text NOT NULL CHECK (severity IN ('HIGH', 'MODERATE')),
    guidance text NOT NULL
);

INSERT INTO medication_catalog (id, name, drug_class, active)
VALUES
    ('70000000-0000-4000-8000-000000000001', 'Warfarin', 'Thuốc chống đông kháng Vitamin K', true),
    ('70000000-0000-4000-8000-000000000002', 'Metformin', 'Thuốc hạ đường huyết (Biguanide)', true),
    ('70000000-0000-4000-8000-000000000003', 'Gliclazide / Sulfonylurea', 'Thuốc kích thích tiết insulin', true),
    ('70000000-0000-4000-8000-000000000004', 'Enalapril / Ức chế men chuyển', 'Thuốc hạ huyết áp (ACEi)', true),
    ('70000000-0000-4000-8000-000000000005', 'Spironolactone (Lợi tiểu giữ Kali)', 'Thuốc lợi tiểu giữ Kali', true),
    ('70000000-0000-4000-8000-000000000006', 'Atorvastatin (Statin)', 'Thuốc hạ mỡ máu', true)
ON CONFLICT (name) DO NOTHING;

INSERT INTO drug_food_interaction (id, medication_id, food_group_id, food_keyword, severity, guidance)
VALUES
    ('71000000-0000-4000-8000-000000000001', '70000000-0000-4000-8000-000000000001', NULL, 'bông cải', 'HIGH',
     'Rau họ cải giàu Vitamin K làm giảm tác dụng chống đông của Warfarin. Duy trì lượng ổn định hằng ngày và trao đổi bác sĩ.'),
    ('71000000-0000-4000-8000-000000000002', '70000000-0000-4000-8000-000000000001', NULL, 'rau', 'MODERATE',
     'Rau lá xanh đậm chứa nhiều Vitamin K; tránh tăng/giảm đột ngột khi dùng Warfarin.'),
    ('71000000-0000-4000-8000-000000000003', '70000000-0000-4000-8000-000000000002', NULL, 'trà sữa', 'MODERATE',
     'Đồ uống nhiều đường tinh luyện gây tăng đường huyết đột ngột, đối kháng mục tiêu kiểm soát của Metformin.'),
    ('71000000-0000-4000-8000-000000000004', '70000000-0000-4000-8000-000000000002', NULL, 'rượu', 'HIGH',
     'Rượu bia làm tăng nguy cơ nhiễm toan lactic khi đang dùng Metformin; cần tránh hoàn toàn.'),
    ('71000000-0000-4000-8000-000000000005', '70000000-0000-4000-8000-000000000003', NULL, 'rượu', 'HIGH',
     'Dùng rượu bia hoặc nhịn bữa khi uống Sulfonylurea dễ gây hạ đường huyết nặng.'),
    ('71000000-0000-4000-8000-000000000006', '70000000-0000-4000-8000-000000000004', NULL, 'nước mắm', 'MODERATE',
     'Thực phẩm nhiều natri làm giảm hiệu quả kiểm soát huyết áp của thuốc ức chế men chuyển (ACEi).'),
    ('71000000-0000-4000-8000-000000000007', '70000000-0000-4000-8000-000000000005', NULL, 'chuối', 'HIGH',
     'Thực phẩm giàu Kali (chuối, bơ, cam) có thể gây tăng Kali máu nguy hiểm khi dùng lợi tiểu giữ Kali.'),
    ('71000000-0000-4000-8000-000000000008', '70000000-0000-4000-8000-000000000006', NULL, 'bưởi', 'HIGH',
     'Bưởi chùm ức chế chuyển hóa Statin, làm tăng nguy cơ tác dụng phụ lên cơ và gan.')
ON CONFLICT (id) DO NOTHING;

COMMIT;
