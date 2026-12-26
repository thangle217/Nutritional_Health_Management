BEGIN;
SET search_path = nutrition, public;

-- Seed 1 demo ISSUED 14-day prescription for benhnhan1 (Lê Văn An) and 1 active medication
INSERT INTO patient_medication (id, patient_id, medication_id, medication_name, dosage, schedule_note, active, recorded_by)
VALUES (
    '72000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000005',
    '70000000-0000-4000-8000-000000000002',
    'Metformin',
    '500 mg',
    'Uống sau bữa sáng và bữa tối',
    true,
    '10000000-0000-4000-8000-000000000003'
)
ON CONFLICT (id) DO NOTHING;

DO $$
DECLARE
    v_today date := (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date;
    v_start date := (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date - 1;
    v_end date := (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date + 12;
    v_presc_id uuid := '80000000-0000-4000-8000-000000000001';
    v_ver_id uuid := '81000000-0000-4000-8000-000000000001';
    v_patient_id uuid := '10000000-0000-4000-8000-000000000005';
    v_assignment_id uuid := '30000000-0000-4000-8000-000000000001';
    v_doctor_id uuid := '10000000-0000-4000-8000-000000000003';
    v_day_id uuid;
    v_offset int;
    v_date date;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM prescription WHERE id = v_presc_id)
       AND EXISTS (SELECT 1 FROM assignment WHERE id = v_assignment_id) THEN
        INSERT INTO prescription (id, patient_id, assignment_id, created_by, period_start, period_end, status)
        VALUES (v_presc_id, v_patient_id, v_assignment_id, v_doctor_id, v_start, v_end, 'ISSUED');

        INSERT INTO prescription_version (
            id, prescription_id, patient_id, version_no,
            effective_on, through_date, target_kcal,
            protein_percent, carb_percent, fat_percent,
            water_ml, avoid_food_notes, patient_instruction,
            created_by, status, published_by, published_at
        )
        VALUES (
            v_ver_id, v_presc_id, v_patient_id, 1,
            v_start, v_end, 1650.00,
            25.00, 50.00, 25.00,
            2000, 'Hạn chế đồ uống nhiều đường, trà sữa và rượu bia.',
            'Ăn đúng giờ để ổn định đường huyết khi đang dùng Metformin.',
            v_doctor_id, 'DRAFT', NULL, NULL
        );

        FOR v_offset IN 0..13 LOOP
            v_date := v_start + v_offset;
            v_day_id := md5('nhom12-demo-day-' || v_offset)::uuid;

            INSERT INTO prescription_day (id, version_id, patient_id, plan_date, note)
            VALUES (v_day_id, v_ver_id, v_patient_id, v_date, 'Thực đơn kiểm soát đường huyết mẫu');

            INSERT INTO prescription_item (id, day_id, slot, food_version_id, quantity, unit)
            VALUES
                (md5('nhom12-demo-item-b1-' || v_offset)::uuid, v_day_id, 'BREAKFAST'::meal_slot, '52000000-0000-4000-8000-000000000001', 150, 'G'),
                (md5('nhom12-demo-item-b2-' || v_offset)::uuid, v_day_id, 'BREAKFAST'::meal_slot, '52000000-0000-4000-8000-000000000004', 200, 'ML'),
                (md5('nhom12-demo-item-l1-' || v_offset)::uuid, v_day_id, 'LUNCH'::meal_slot, '52000000-0000-4000-8000-000000000001', 200, 'G'),
                (md5('nhom12-demo-item-l2-' || v_offset)::uuid, v_day_id, 'LUNCH'::meal_slot, '52000000-0000-4000-8000-000000000002', 150, 'G'),
                (md5('nhom12-demo-item-l3-' || v_offset)::uuid, v_day_id, 'LUNCH'::meal_slot, '52000000-0000-4000-8000-000000000003', 150, 'G'),
                (md5('nhom12-demo-item-d1-' || v_offset)::uuid, v_day_id, 'DINNER'::meal_slot, '52000000-0000-4000-8000-000000000001', 150, 'G'),
                (md5('nhom12-demo-item-d2-' || v_offset)::uuid, v_day_id, 'DINNER'::meal_slot, '52000000-0000-4000-8000-000000000002', 150, 'G'),
                (md5('nhom12-demo-item-d3-' || v_offset)::uuid, v_day_id, 'DINNER'::meal_slot, '52000000-0000-4000-8000-000000000003', 200, 'G');

            INSERT INTO applied_prescription_day (patient_id, plan_date, day_id)
            VALUES (v_patient_id, v_date, v_day_id)
            ON CONFLICT (patient_id, plan_date) DO NOTHING;
        END LOOP;

        UPDATE prescription_version
        SET status = 'PUBLISHED', published_by = v_doctor_id, published_at = now()
        WHERE id = v_ver_id;
    END IF;
END $$;

COMMIT;
