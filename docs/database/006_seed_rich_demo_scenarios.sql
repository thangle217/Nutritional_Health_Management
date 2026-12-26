BEGIN;
SET search_path = nutrition, public;

-- Seed dữ liệu giả định đa dạng kịch bản (idempotent: chạy lại nhiều lần không lỗi, không trùng).
-- Mật khẩu chung cho toàn bộ tài khoản demo: Demo@123456
-- Dải UUID dành riêng cho V6: 90000000-... đến 9f000000-...

-- 1. Tài khoản mới (14 tài khoản mới + 7 cũ = 21 tài khoản, đủ mọi vai trò & trạng thái)
INSERT INTO app_user (id, role, full_name, email, phone, email_verified_at, phone_verified_at, password_hash, status, failed_login_count, locked_until, last_login_at)
VALUES
    ('90000000-0000-4000-8000-000000000001', 'ADMIN', 'Nguyễn Minh Quang', 'admin2@nhom12.local', '+84902000001', now(), now(), '$2a$10$A9gvPpq2npaG7x7tko835e0gNL1qx7I4Yi//NvXfW6sMf2KSFrKLK', 'ACTIVE', 0, NULL, now() - interval '2 hours'),
    ('90000000-0000-4000-8000-000000000002', 'DOCTOR', 'BS. Võ Thị Mai Hương', 'bacsi3@nhom12.local', '+84902000002', now(), now(), '$2a$10$A9gvPpq2npaG7x7tko835e0gNL1qx7I4Yi//NvXfW6sMf2KSFrKLK', 'ACTIVE', 0, NULL, now() - interval '3 hours'),
    ('90000000-0000-4000-8000-000000000003', 'DOCTOR', 'BS. Đặng Hoàng Nam', 'bacsi4@nhom12.local', '+84902000003', now(), now(), '$2a$10$A9gvPpq2npaG7x7tko835e0gNL1qx7I4Yi//NvXfW6sMf2KSFrKLK', 'PENDING_APPROVAL', 0, NULL, NULL),
    ('90000000-0000-4000-8000-000000000004', 'PATIENT', 'Phạm Minh Tuấn', 'benhnhan4@nhom12.local', '+84902000004', now(), now(), '$2a$10$A9gvPpq2npaG7x7tko835e0gNL1qx7I4Yi//NvXfW6sMf2KSFrKLK', 'ACTIVE', 0, NULL, now() - interval '4 hours'),
    ('90000000-0000-4000-8000-000000000005', 'PATIENT', 'Hoàng Thu Hà', 'benhnhan5@nhom12.local', '+84902000005', now(), now(), '$2a$10$A9gvPpq2npaG7x7tko835e0gNL1qx7I4Yi//NvXfW6sMf2KSFrKLK', 'ACTIVE', 0, NULL, now() - interval '6 hours'),
    ('90000000-0000-4000-8000-000000000006', 'PATIENT', 'Vũ Đình Khoa', 'benhnhan6@nhom12.local', '+84902000006', now(), now(), '$2a$10$A9gvPpq2npaG7x7tko835e0gNL1qx7I4Yi//NvXfW6sMf2KSFrKLK', 'ACTIVE', 0, NULL, now() - interval '1 hour'),
    ('90000000-0000-4000-8000-000000000007', 'PATIENT', 'Đỗ Ngọc Linh', 'benhnhan7@nhom12.local', '+84902000007', now(), now(), '$2a$10$A9gvPpq2npaG7x7tko835e0gNL1qx7I4Yi//NvXfW6sMf2KSFrKLK', 'ACTIVE', 0, NULL, now() - interval '5 hours'),
    ('90000000-0000-4000-8000-000000000008', 'PATIENT', 'Bùi Quốc Bảo', 'benhnhan8@nhom12.local', '+84902000008', now(), now(), '$2a$10$A9gvPpq2npaG7x7tko835e0gNL1qx7I4Yi//NvXfW6sMf2KSFrKLK', 'ACTIVE', 0, NULL, now() - interval '1 day'),
    ('90000000-0000-4000-8000-000000000009', 'PATIENT', 'Ngô Thanh Thảo', 'benhnhan9@nhom12.local', '+84902000009', now(), now(), '$2a$10$A9gvPpq2npaG7x7tko835e0gNL1qx7I4Yi//NvXfW6sMf2KSFrKLK', 'ACTIVE', 0, NULL, now() - interval '1 day'),
    ('90000000-0000-4000-8000-000000000010', 'PATIENT', 'Lý Gia Huy', 'benhnhan10@nhom12.local', '+84902000010', now(), NULL, '$2a$10$A9gvPpq2npaG7x7tko835e0gNL1qx7I4Yi//NvXfW6sMf2KSFrKLK', 'ACTIVE', 0, NULL, now() - interval '2 days'),
    ('90000000-0000-4000-8000-000000000011', 'PATIENT', 'Trịnh Thị Kim Oanh', 'benhnhan11@nhom12.local', '+84902000011', now(), now(), '$2a$10$A9gvPpq2npaG7x7tko835e0gNL1qx7I4Yi//NvXfW6sMf2KSFrKLK', 'ACTIVE', 0, NULL, now() - interval '5 days'),
    ('90000000-0000-4000-8000-000000000012', 'PATIENT', 'Đinh Văn Phong', 'benhnhan12@nhom12.local', '+84902000012', now(), now(), '$2a$10$A9gvPpq2npaG7x7tko835e0gNL1qx7I4Yi//NvXfW6sMf2KSFrKLK', 'ACTIVE', 0, NULL, now() - interval '12 hours'),
    ('90000000-0000-4000-8000-000000000013', 'PATIENT', 'Phan Thị Mỹ Duyên', 'benhnhan13@nhom12.local', '+84902000013', now(), now(), '$2a$10$A9gvPpq2npaG7x7tko835e0gNL1qx7I4Yi//NvXfW6sMf2KSFrKLK', 'LOCKED', 5, now() + interval '1 day', now() - interval '3 days'),
    ('90000000-0000-4000-8000-000000000014', 'PATIENT', 'Tô Hoàng Minh', 'benhnhan14@nhom12.local', '+84902000014', now(), now(), '$2a$10$A9gvPpq2npaG7x7tko835e0gNL1qx7I4Yi//NvXfW6sMf2KSFrKLK', 'ACTIVE', 0, NULL, now() - interval '2 hours')
ON CONFLICT (id) DO NOTHING;

INSERT INTO clinician (id, role, specialty, qualifications, experience, academic_title, work_contact)
VALUES
    ('90000000-0000-4000-8000-000000000002', 'DOCTOR', 'Dinh dưỡng Nhi & Thai kỳ', 'Thạc sĩ Dinh dưỡng', '7 năm', 'Bác sĩ điều trị', '028-3800-1004'),
    ('90000000-0000-4000-8000-000000000003', 'DOCTOR', 'Dinh dưỡng Thận & Tiết niệu', 'Bác sĩ Chuyên khoa I', '5 năm', 'Bác sĩ điều trị', '028-3800-1005')
ON CONFLICT (id) DO NOTHING;

INSERT INTO patient (id, date_of_birth, sex, address, baseline_height_cm, baseline_weight_kg, activity_level, goals, medical_history)
VALUES
    ('90000000-0000-4000-8000-000000000004', DATE '1972-08-19', 'MALE', 'Quận 1, TP.HCM', 169.00, 76.00, 'LIGHT', 'Giảm muối dưới 2.000 mg/ngày và kiểm soát huyết áp < 130/80 mmHg', 'Tăng huyết áp độ II, rối loạn lipid máu'),
    ('90000000-0000-4000-8000-000000000005', DATE '1983-01-27', 'FEMALE', 'Quận 7, TP.HCM', 160.00, 63.50, 'LIGHT', 'Giữ đường huyết ổn định và duy trì Vitamin K đều đặn khi dùng Warfarin', 'Đái tháo đường type 2, bệnh thận mạn nhẹ, rung nhĩ'),
    ('90000000-0000-4000-8000-000000000006', DATE '1990-06-08', 'MALE', 'Quận Tân Bình, TP.HCM', 173.00, 91.50, 'MODERATE', 'Giảm 8 kg trong 12 tuần và cải thiện men gan', 'Béo phì độ I, gan nhiễm mỡ không do rượu'),
    ('90000000-0000-4000-8000-000000000007', DATE '1996-09-12', 'FEMALE', 'Quận Phú Nhuận, TP.HCM', 161.00, 64.00, 'LIGHT', 'Kiểm soát đường huyết sau ăn 2 giờ trong thai kỳ', 'Đái tháo đường thai kỳ tuần 26'),
    ('90000000-0000-4000-8000-000000000008', DATE '1985-12-03', 'MALE', 'Quận 10, TP.HCM', 171.00, 79.00, 'SEDENTARY', 'Tư vấn thực đơn giảm acid uric', 'Gout mạn tính'),
    ('90000000-0000-4000-8000-000000000009', DATE '1992-04-15', 'FEMALE', 'TP. Thủ Đức, TP.HCM', 157.00, 58.50, 'LIGHT', 'Ổn định đường huyết và tăng chất xơ', 'Tiền đái tháo đường'),
    ('90000000-0000-4000-8000-000000000010', DATE '2000-02-20', 'MALE', 'Quận Gò Vấp, TP.HCM', 176.00, 68.00, 'MODERATE', 'Xây dựng chế độ ăn tăng cơ an toàn', 'Không bệnh nền'),
    ('90000000-0000-4000-8000-000000000011', DATE '1980-10-05', 'FEMALE', 'Quận 5, TP.HCM', 156.00, 61.00, 'SEDENTARY', 'Theo dõi huyết áp buổi sáng', 'Tăng huyết áp nhẹ'),
    ('90000000-0000-4000-8000-000000000012', DATE '1975-07-11', 'MALE', 'Huyện Bình Chánh, TP.HCM', 166.00, 72.00, 'LIGHT', 'Điều chỉnh chế độ ăn ít purin sau đợt điều trị', 'Gout, rối loạn chuyển hóa'),
    ('90000000-0000-4000-8000-000000000013', DATE '1998-03-09', 'FEMALE', 'Quận 11, TP.HCM', 162.00, 55.00, 'MODERATE', 'Duy trì cân nặng chuẩn', 'Không bệnh nền'),
    ('90000000-0000-4000-8000-000000000014', DATE '1991-11-28', 'MALE', 'Quận 4, TP.HCM', 172.00, 77.50, 'LIGHT', 'Hạ LDL cholesterol và giảm cân lành mạnh', 'Rối loạn lipid máu')
ON CONFLICT (id) DO NOTHING;

-- 2. Danh mục bệnh lý & dị nguyên mở rộng
INSERT INTO condition_catalog (id, name)
VALUES
    ('91000000-0000-4000-8000-000000000001', 'Đái tháo đường thai kỳ'),
    ('91000000-0000-4000-8000-000000000002', 'Gan nhiễm mỡ không do rượu'),
    ('91000000-0000-4000-8000-000000000003', 'Béo phì độ I–II'),
    ('91000000-0000-4000-8000-000000000004', 'Gout / Tăng acid uric máu')
ON CONFLICT (name) DO NOTHING;

INSERT INTO allergen (id, name)
VALUES
    ('91100000-0000-4000-8000-000000000001', 'Trứng gà'),
    ('91100000-0000-4000-8000-000000000002', 'Đậu nành'),
    ('91100000-0000-4000-8000-000000000003', 'Cá biển')
ON CONFLICT (name) DO NOTHING;

-- 3. Hồ sơ tiếp nhận (đủ trạng thái: VERIFIED chưa phân công, NEEDS_INFORMATION, SUBMITTED)
INSERT INTO patient_intake (id, patient_id, previously_examined_here, requested_doctor_id, facility_visit_ref, declaration_notes, status, submitted_at, reviewed_by, reviewed_at, response)
VALUES
    ('92000000-0000-4000-8000-000000000004', '90000000-0000-4000-8000-000000000004', true, '10000000-0000-4000-8000-000000000003', 'PK-2026-1024', 'Đã khám tim mạch & nội tiết', 'VERIFIED', now() - interval '15 days', '10000000-0000-4000-8000-000000000002', now() - interval '14 days', 'Đủ điều kiện theo dõi dinh dưỡng'),
    ('92000000-0000-4000-8000-000000000005', '90000000-0000-4000-8000-000000000005', true, '10000000-0000-4000-8000-000000000003', 'PK-2026-1035', 'Có dùng Warfarin định kỳ', 'VERIFIED', now() - interval '11 days', '10000000-0000-4000-8000-000000000002', now() - interval '10 days', 'Đủ điều kiện; ưu tiên kiểm tra tương tác thuốc'),
    ('92000000-0000-4000-8000-000000000006', '90000000-0000-4000-8000-000000000006', true, '10000000-0000-4000-8000-000000000004', 'PK-2026-1041', 'Đã siêu âm gan tháng 12/2026', 'VERIFIED', now() - interval '18 days', '10000000-0000-4000-8000-000000000002', now() - interval '17 days', 'Xác minh hồ sơ hợp lệ'),
    ('92000000-0000-4000-8000-000000000007', '90000000-0000-4000-8000-000000000007', true, '90000000-0000-4000-8000-000000000002', 'PK-2026-1052', 'Chuyển từ khoa Sản sàng lọc tiểu đường thai kỳ', 'VERIFIED', now() - interval '25 days', '10000000-0000-4000-8000-000000000002', now() - interval '24 days', 'Tiếp nhận ưu tiên sản phụ'),
    ('92000000-0000-4000-8000-000000000008', '90000000-0000-4000-8000-000000000008', true, '90000000-0000-4000-8000-000000000002', 'PK-2026-1190', 'Đã có xét nghiệm acid uric', 'VERIFIED', now() - interval '2 days', '10000000-0000-4000-8000-000000000002', now() - interval '1 day', 'Đã xác minh, đang chờ phân công bác sĩ'),
    ('92000000-0000-4000-8000-000000000009', '90000000-0000-4000-8000-000000000009', true, '10000000-0000-4000-8000-000000000003', 'PK-2026-1201', 'Đã từng khám tổng quát', 'NEEDS_INFORMATION', now() - interval '3 days', '10000000-0000-4000-8000-000000000002', now() - interval '2 days', 'Vui lòng bổ sung kết quả xét nghiệm HbA1c gần nhất và ghi rõ mã lượt khám trên hóa đơn.'),
    ('92000000-0000-4000-8000-000000000011', '90000000-0000-4000-8000-000000000011', true, '10000000-0000-4000-8000-000000000004', 'PK-2026-0999', 'Tái khám huyết áp định kỳ', 'VERIFIED', now() - interval '16 days', '10000000-0000-4000-8000-000000000002', now() - interval '15 days', 'Đã xác minh hồ sơ'),
    ('92000000-0000-4000-8000-000000000012', '90000000-0000-4000-8000-000000000012', true, '90000000-0000-4000-8000-000000000002', 'PK-2026-1010', 'Điều trị Gout ngoại trú', 'VERIFIED', now() - interval '20 days', '10000000-0000-4000-8000-000000000002', now() - interval '19 days', 'Đủ điều kiện theo dõi'),
    ('92000000-0000-4000-8000-000000000014', '90000000-0000-4000-8000-000000000014', true, '90000000-0000-4000-8000-000000000002', 'PK-2026-1230', 'Gửi hồ sơ xét nghiệm mỡ máu mới nhất', 'SUBMITTED', now() - interval '5 hours', NULL, NULL, NULL)
ON CONFLICT (id) DO NOTHING;

-- 4. Phân công theo dõi (TRACKING, AUTO_SUSPENDED, WAITING_CAPACITY)
INSERT INTO assignment (id, patient_id, doctor_id, assigned_by, started_at, ended_at, status, active_slot, reason)
VALUES
    ('93000000-0000-4000-8000-000000000004', '90000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000002', now() - interval '14 days', NULL, 'TRACKING', 2, 'Theo dõi tăng huyết áp & lipid máu'),
    ('93000000-0000-4000-8000-000000000005', '90000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000002', now() - interval '10 days', NULL, 'TRACKING', 3, 'Theo dõi đái tháo đường kèm Warfarin'),
    ('93000000-0000-4000-8000-000000000006', '90000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000002', now() - interval '17 days', NULL, 'TRACKING', 1, 'Theo dõi giảm cân & gan nhiễm mỡ'),
    ('93000000-0000-4000-8000-000000000007', '90000000-0000-4000-8000-000000000007', '90000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', now() - interval '24 days', NULL, 'TRACKING', 1, 'Theo dõi đái tháo đường thai kỳ'),
    ('93000000-0000-4000-8000-000000000011', '90000000-0000-4000-8000-000000000011', '10000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000002', now() - interval '15 days', NULL, 'AUTO_SUSPENDED', NULL, 'Tự động tạm ngưng do quá hạn không nhập dữ liệu'),
    ('93000000-0000-4000-8000-000000000012', '90000000-0000-4000-8000-000000000012', '90000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', now() - interval '19 days', NULL, 'WAITING_CAPACITY', NULL, 'Đang chờ mở lại suất theo dõi mới')
ON CONFLICT (id) DO NOTHING;

INSERT INTO conversation (id, assignment_id)
VALUES
    ('93100000-0000-4000-8000-000000000004', '93000000-0000-4000-8000-000000000004'),
    ('93100000-0000-4000-8000-000000000005', '93000000-0000-4000-8000-000000000005'),
    ('93100000-0000-4000-8000-000000000006', '93000000-0000-4000-8000-000000000006'),
    ('93100000-0000-4000-8000-000000000007', '93000000-0000-4000-8000-000000000007'),
    ('93100000-0000-4000-8000-000000000011', '93000000-0000-4000-8000-000000000011'),
    ('93100000-0000-4000-8000-000000000012', '93000000-0000-4000-8000-000000000012')
ON CONFLICT (assignment_id) DO NOTHING;

INSERT INTO tracking_event (id, assignment_id, event_type, actor_id, reason, happened_at)
VALUES
    ('93200000-0000-4000-8000-000000000001', '93000000-0000-4000-8000-000000000004', 'ASSIGNED', '10000000-0000-4000-8000-000000000002', 'Phân công theo dõi tăng huyết áp', now() - interval '14 days'),
    ('93200000-0000-4000-8000-000000000002', '93000000-0000-4000-8000-000000000011', 'AUTO_SUSPENDED', NULL, 'Thiếu dữ liệu nhật ký và sinh hiệu 4 ngày liên tiếp', now() - interval '1 day'),
    ('93200000-0000-4000-8000-000000000003', '93000000-0000-4000-8000-000000000012', 'WAITING_CAPACITY', '10000000-0000-4000-8000-000000000002', 'Chuyển chờ suất sau khi dừng sớm phiếu cũ', now() - interval '3 days')
ON CONFLICT (id) DO NOTHING;

-- Yêu cầu tạm dừng đang PENDING của benhnhan5 (chờ bacsi1 duyệt)
INSERT INTO tracking_pause (id, patient_id, assignment_id, start_date, end_date, reason, requested_by, status)
VALUES
    ('93300000-0000-4000-8000-000000000001', '90000000-0000-4000-8000-000000000005', '93000000-0000-4000-8000-000000000005',
     (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date + 2, (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date + 4,
     'Về quê dự đám giỗ 3 ngày, xin tạm ngưng ghi nhật ký', '90000000-0000-4000-8000-000000000005', 'PENDING')
ON CONFLICT (id) DO NOTHING;

-- 5. Khai báo bệnh lý, dị ứng & thuốc đang dùng
INSERT INTO health_declaration (id, patient_id, kind, condition_id, allergen_id, patient_description, status, severity)
VALUES
    ('94000000-0000-4000-8000-000000000001', '90000000-0000-4000-8000-000000000004', 'CONDITION', '40000000-0000-4000-8000-000000000002', NULL, 'Tăng huyết áp độ II đang điều trị thuốc', 'CONFIRMED', NULL),
    ('94000000-0000-4000-8000-000000000002', '90000000-0000-4000-8000-000000000004', 'CONDITION', '40000000-0000-4000-8000-000000000003', NULL, 'Rối loạn lipid máu hỗn hợp', 'CONFIRMED', NULL),
    ('94000000-0000-4000-8000-000000000003', '90000000-0000-4000-8000-000000000004', 'ALLERGY', NULL, '41000000-0000-4000-8000-000000000001', 'Phản vệ nhẹ, nổi mề đay toàn thân sau khi ăn tôm', 'CONFIRMED', 'CRITICAL'),
    ('94000000-0000-4000-8000-000000000004', '90000000-0000-4000-8000-000000000005', 'CONDITION', '40000000-0000-4000-8000-000000000001', NULL, 'Đái tháo đường type 2 đã 4 năm', 'CONFIRMED', NULL),
    ('94000000-0000-4000-8000-000000000005', '90000000-0000-4000-8000-000000000005', 'CONDITION', '40000000-0000-4000-8000-000000000004', NULL, 'Bệnh thận mạn giai đoạn nhẹ', 'CONFIRMED', NULL),
    ('94000000-0000-4000-8000-000000000006', '90000000-0000-4000-8000-000000000005', 'ALLERGY', NULL, '41000000-0000-4000-8000-000000000002', 'Nghi ngờ ngứa họng khi ăn đậu phộng, chưa rõ mức độ', 'CONFIRMED', 'UNKNOWN'),
    ('94000000-0000-4000-8000-000000000007', '90000000-0000-4000-8000-000000000005', 'ALLERGY', NULL, '91100000-0000-4000-8000-000000000001', 'Mới khai báo nghi dị ứng trứng gà, chờ bác sĩ xác nhận', 'PENDING', NULL),
    ('94000000-0000-4000-8000-000000000008', '90000000-0000-4000-8000-000000000006', 'CONDITION', '91000000-0000-4000-8000-000000000003', NULL, 'Béo phì độ I (BMI ban đầu > 30)', 'CONFIRMED', NULL),
    ('94000000-0000-4000-8000-000000000009', '90000000-0000-4000-8000-000000000006', 'CONDITION', '91000000-0000-4000-8000-000000000002', NULL, 'Gan nhiễm mỡ không do rượu độ 2', 'CONFIRMED', NULL),
    ('94000000-0000-4000-8000-000000000010', '90000000-0000-4000-8000-000000000007', 'CONDITION', '91000000-0000-4000-8000-000000000001', NULL, 'Đái tháo đường thai kỳ tuần 26', 'CONFIRMED', NULL),
    ('94000000-0000-4000-8000-000000000011', '90000000-0000-4000-8000-000000000007', 'ALLERGY', NULL, '41000000-0000-4000-8000-000000000004', 'Nhạy cảm nhẹ với gluten, đầy hơi nếu ăn nhiều', 'CONFIRMED', 'NON_CRITICAL'),
    ('94000000-0000-4000-8000-000000000012', '90000000-0000-4000-8000-000000000012', 'CONDITION', '91000000-0000-4000-8000-000000000004', NULL, 'Tăng acid uric máu tái phát', 'CONFIRMED', NULL)
ON CONFLICT (id) DO NOTHING;

INSERT INTO patient_medication (id, patient_id, medication_id, medication_name, dosage, schedule_note, active, recorded_by)
VALUES
    ('94100000-0000-4000-8000-000000000001', '90000000-0000-4000-8000-000000000004', '70000000-0000-4000-8000-000000000004', 'Enalapril / Ức chế men chuyển', '10 mg', 'Uống buổi sáng trước ăn', true, '10000000-0000-4000-8000-000000000003'),
    ('94100000-0000-4000-8000-000000000002', '90000000-0000-4000-8000-000000000004', '70000000-0000-4000-8000-000000000006', 'Atorvastatin (Statin)', '20 mg', 'Uống buổi tối trước ngủ', true, '10000000-0000-4000-8000-000000000003'),
    ('94100000-0000-4000-8000-000000000003', '90000000-0000-4000-8000-000000000005', '70000000-0000-4000-8000-000000000001', 'Warfarin', '2.5 mg', 'Uống cố định 19:00 mỗi ngày', true, '10000000-0000-4000-8000-000000000003'),
    ('94100000-0000-4000-8000-000000000004', '90000000-0000-4000-8000-000000000005', '70000000-0000-4000-8000-000000000002', 'Metformin', '850 mg', 'Uống ngay sau bữa trưa và tối', true, '10000000-0000-4000-8000-000000000003'),
    ('94100000-0000-4000-8000-000000000005', '90000000-0000-4000-8000-000000000006', '70000000-0000-4000-8000-000000000005', 'Spironolactone (Lợi tiểu giữ Kali)', '25 mg', 'Uống buổi sáng sau ăn', true, '10000000-0000-4000-8000-000000000004')
ON CONFLICT (id) DO NOTHING;

-- 6. Nhóm thực phẩm mới & 18 món ăn đa dạng (tổng 24 món)
INSERT INTO food_group (id, name, active)
VALUES
    ('95000000-0000-4000-8000-000000000001', 'Hạt, dầu lành mạnh & gia vị', true),
    ('95000000-0000-4000-8000-000000000002', 'Đồ ngọt & thức ăn nhanh (tạm ẩn)', false)
ON CONFLICT (name) DO NOTHING;

INSERT INTO food (id, status)
VALUES
    ('95100000-0000-4000-8000-000000000001', 'AVAILABLE'),
    ('95100000-0000-4000-8000-000000000002', 'AVAILABLE'),
    ('95100000-0000-4000-8000-000000000003', 'AVAILABLE'),
    ('95100000-0000-4000-8000-000000000004', 'AVAILABLE'),
    ('95100000-0000-4000-8000-000000000005', 'AVAILABLE'),
    ('95100000-0000-4000-8000-000000000006', 'AVAILABLE'),
    ('95100000-0000-4000-8000-000000000007', 'AVAILABLE'),
    ('95100000-0000-4000-8000-000000000008', 'AVAILABLE'),
    ('95100000-0000-4000-8000-000000000009', 'AVAILABLE'),
    ('95100000-0000-4000-8000-000000000010', 'AVAILABLE'),
    ('95100000-0000-4000-8000-000000000011', 'AVAILABLE'),
    ('95100000-0000-4000-8000-000000000012', 'AVAILABLE'),
    ('95100000-0000-4000-8000-000000000013', 'RESTRICTED'),
    ('95100000-0000-4000-8000-000000000014', 'RESTRICTED'),
    ('95100000-0000-4000-8000-000000000015', 'SUSPENDED'),
    ('95100000-0000-4000-8000-000000000016', 'DRAFT'),
    ('95100000-0000-4000-8000-000000000017', 'DRAFT'),
    ('95100000-0000-4000-8000-000000000018', 'DRAFT')
ON CONFLICT (id) DO NOTHING;

INSERT INTO food_version (id, food_id, version_no, food_group_id, name, preparation, base_unit, base_quantity,
                          kcal, protein_g, carb_g, fat_g, fiber_g, sugar_g, sodium_mg, cholesterol_mg, glycemic_index,
                          proposed_by, reviewed_by, reviewed_at, status, review_note)
VALUES
    ('95200000-0000-4000-8000-000000000001', '95100000-0000-4000-8000-000000000001', 1, '50000000-0000-4000-8000-000000000001',
     'Cháo yến mạch hạt chia', 'Nấu yến mạch cán dẹt với nước lọc, rắc hạt chia', 'G', 250, 185.000, 7.000, 29.000, 4.500, 6.200, 1.000, 22.000, 0.000, 52.00,
     '10000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000002', now() - interval '15 days', 'PUBLISHED', 'Bữa sáng tốt cho đường huyết và mỡ máu'),
    ('95200000-0000-4000-8000-000000000002', '95100000-0000-4000-8000-000000000002', 1, '50000000-0000-4000-8000-000000000001',
     'Bánh mì nguyên cám', 'Nướng nhẹ không phết bơ', 'G', 60, 150.000, 6.400, 26.000, 2.200, 4.200, 2.400, 240.000, 0.000, 51.00,
     '90000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', now() - interval '15 days', 'PUBLISHED', 'Chứa gluten, lưu ý bệnh nhân nhạy cảm'),
    ('95200000-0000-4000-8000-000000000003', '95100000-0000-4000-8000-000000000003', 1, '50000000-0000-4000-8000-000000000001',
     'Khoai lang mật hấp', 'Hấp nguyên củ, ăn ấm', 'G', 100, 90.000, 2.000, 20.700, 0.150, 3.300, 6.500, 36.000, 0.000, 54.00,
     '10000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000002', now() - interval '15 days', 'PUBLISHED', 'Tinh bột hấp thu vừa'),
    ('95200000-0000-4000-8000-000000000004', '95100000-0000-4000-8000-000000000004', 1, '50000000-0000-4000-8000-000000000002',
     'Cá hồi áp chảo chanh dây', 'Áp chảo bằng dầu ô liu ít muối, rưới sốt chanh dây', 'G', 100, 208.000, 20.400, 0.000, 13.400, 0.000, 0.000, 59.000, 55.000, 0.00,
     '10000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000002', now() - interval '14 days', 'PUBLISHED', 'Giàu omega-3, tốt cho tim mạch'),
    ('95200000-0000-4000-8000-000000000005', '95100000-0000-4000-8000-000000000005', 1, '50000000-0000-4000-8000-000000000002',
     'Tôm hấp sả gừng', 'Hấp cách thủy không chấm muối mặn', 'G', 100, 99.000, 24.000, 0.200, 0.300, 0.000, 0.000, 111.000, 189.000, 0.00,
     '10000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000002', now() - interval '14 days', 'PUBLISHED', 'Cảnh báo dị ứng hải sản có vỏ'),
    ('95200000-0000-4000-8000-000000000006', '95100000-0000-4000-8000-000000000006', 1, '50000000-0000-4000-8000-000000000002',
     'Đậu hũ non hấp nấm đông cô', 'Hấp cách thủy, nêm nhạt hành lá', 'G', 150, 95.000, 10.500, 4.500, 4.000, 1.500, 0.800, 35.000, 0.000, 15.00,
     '10000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000002', now() - interval '14 days', 'PUBLISHED', 'Đạm thực vật phù hợp bữa tối nhẹ'),
    ('95200000-0000-4000-8000-000000000007', '95100000-0000-4000-8000-000000000007', 1, '50000000-0000-4000-8000-000000000002',
     'Trứng gà luộc lòng đào', 'Luộc 7 phút, không chấm muối', 'G', 50, 78.000, 6.300, 0.600, 5.300, 0.000, 0.500, 62.000, 186.000, 0.00,
     '90000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', now() - interval '13 days', 'PUBLISHED', 'Nguồn đạm dễ tiêu cho bữa sáng'),
    ('95200000-0000-4000-8000-000000000008', '95100000-0000-4000-8000-000000000008', 1, '50000000-0000-4000-8000-000000000003',
     'Canh bí đao nấu thịt nạc', 'Nấu thanh đạm, giảm tối đa nước mắm', 'ML', 250, 82.000, 7.500, 6.800, 2.800, 1.900, 210.000, 16.000, 0.000, 15.00,
     '10000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000002', now() - interval '13 days', 'PUBLISHED', 'Dễ ăn, ít năng lượng'),
    ('95200000-0000-4000-8000-000000000009', '95100000-0000-4000-8000-000000000009', 1, '50000000-0000-4000-8000-000000000003',
     'Rau cải bó xôi xào tỏi ít dầu', 'Xào nhanh 1 phút với 3 ml dầu ô liu', 'G', 100, 48.000, 2.900, 3.600, 2.400, 2.200, 0.400, 79.000, 0.000, 15.00,
     '10000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000002', now() - interval '12 days', 'PUBLISHED', 'Lưu ý Vitamin K khi bệnh nhân dùng Warfarin'),
    ('95200000-0000-4000-8000-000000000010', '95100000-0000-4000-8000-000000000010', 1, '50000000-0000-4000-8000-000000000003',
     'Chuối tiêu chín', 'Ăn tươi làm bữa phụ', 'G', 100, 89.000, 1.100, 22.800, 0.300, 2.600, 12.200, 1.000, 0.000, 51.00,
     '10000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000002', now() - interval '12 days', 'PUBLISHED', 'Giàu kali, cẩn trọng khi dùng lợi tiểu giữ Kali'),
    ('95200000-0000-4000-8000-000000000011', '95100000-0000-4000-8000-000000000011', 1, '50000000-0000-4000-8000-000000000003',
     'Bưởi da xanh', 'Tách múi ăn tươi', 'G', 100, 38.000, 0.800, 9.600, 0.100, 1.400, 7.000, 1.000, 0.000, 25.00,
     '10000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000002', now() - interval '12 days', 'PUBLISHED', 'Chú ý tương tác khi bệnh nhân dùng Statin'),
    ('95200000-0000-4000-8000-000000000012', '95100000-0000-4000-8000-000000000012', 1, '50000000-0000-4000-8000-000000000004',
     'Sữa chua Hy Lạp không đường', 'Ướp lạnh, có thể trộn hạt chia', 'G', 100, 59.000, 10.000, 3.600, 0.400, 0.000, 3.200, 36.000, 5.000, 11.00,
     '90000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', now() - interval '11 days', 'PUBLISHED', 'Giàu đạm, ít đường cho bữa phụ'),
    ('95200000-0000-4000-8000-000000000013', '95100000-0000-4000-8000-000000000013', 1, '95000000-0000-4000-8000-000000000001',
     'Bơ đậu phộng nguyên chất', 'Không đường, phết mỏng trên bánh mì', 'G', 15, 90.000, 3.800, 3.000, 7.600, 1.000, 1.200, 25.000, 0.000, 14.00,
     '10000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000002', now() - interval '11 days', 'PUBLISHED', 'Món hạn chế: giàu năng lượng & chứa đậu phộng'),
    ('95200000-0000-4000-8000-000000000014', '95100000-0000-4000-8000-000000000014', 1, '95000000-0000-4000-8000-000000000001',
     'Nước tương ít muối', 'Dùng chấm rất ít khi hấp luộc', 'ML', 15, 10.000, 1.300, 1.000, 0.000, 0.100, 0.400, 520.000, 0.000, 0.00,
     '10000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000002', now() - interval '11 days', 'PUBLISHED', 'Hạn chế cho tăng huyết áp và bệnh thận mạn'),
    ('95200000-0000-4000-8000-000000000015', '95100000-0000-4000-8000-000000000015', 1, '50000000-0000-4000-8000-000000000005',
     'Nước tăng lực có gas', 'Đồ uống mẫu bị đình chỉ kê đơn', 'ML', 250, 115.000, 0.000, 28.000, 0.000, 0.000, 27.000, 110.000, 0.000, 89.00,
     '10000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000002', now() - interval '10 days', 'PUBLISHED', 'Đình chỉ vì lượng đường và caffein cao'),
    ('95200000-0000-4000-8000-000000000016', '95100000-0000-4000-8000-000000000016', 1, '50000000-0000-4000-8000-000000000001',
     'Phở gà ta ít bánh phở', 'Nước dùng trong hớt béo, thịt gà bỏ da', 'G', 450, 340.000, 28.000, 42.000, 6.000, 1.500, 2.000, 680.000, 58.000, 58.00,
     '10000000-0000-4000-8000-000000000003', NULL, NULL, 'IN_REVIEW', NULL),
    ('95200000-0000-4000-8000-000000000017', '95100000-0000-4000-8000-000000000017', 1, '50000000-0000-4000-8000-000000000003',
     'Sinh tố bơ không đường', 'Xay bơ sáp với sữa hạt không đường', 'ML', 250, 220.000, 3.200, 10.500, 18.500, 6.800, 0.800, 42.000, 0.000, 15.00,
     '90000000-0000-4000-8000-000000000002', NULL, NULL, 'IN_REVIEW', NULL),
    ('95200000-0000-4000-8000-000000000018', '95100000-0000-4000-8000-000000000018', 1, '50000000-0000-4000-8000-000000000005',
     'Bánh tráng trộn cay mặn', 'Món ăn vặt nhiều natri và dầu chiên', 'G', 150, 380.000, 7.000, 58.000, 13.000, 1.200, 9.500, 980.000, 22.000, 74.00,
     '10000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000002', now() - interval '4 days', 'REJECTED', 'Không đạt chuẩn dinh dưỡng lâm sàng (natri quá cao)')
ON CONFLICT (food_id, version_no) DO NOTHING;

INSERT INTO food_unit_conversion (food_version_id, unit_name, to_base_unit)
VALUES
    ('95200000-0000-4000-8000-000000000002', 'LÁT', 30.0000),
    ('95200000-0000-4000-8000-000000000007', 'QUẢ', 50.0000),
    ('95200000-0000-4000-8000-000000000010', 'QUẢ', 100.0000),
    ('95200000-0000-4000-8000-000000000011', 'MÚI', 50.0000),
    ('95200000-0000-4000-8000-000000000012', 'HŨ', 100.0000),
    ('95200000-0000-4000-8000-000000000016', 'TÔ', 450.0000)
ON CONFLICT (food_version_id, unit_name) DO NOTHING;

INSERT INTO food_allergen (food_version_id, allergen_id)
VALUES
    ('95200000-0000-4000-8000-000000000002', '41000000-0000-4000-8000-000000000004'),
    ('95200000-0000-4000-8000-000000000004', '91100000-0000-4000-8000-000000000003'),
    ('95200000-0000-4000-8000-000000000005', '41000000-0000-4000-8000-000000000001'),
    ('95200000-0000-4000-8000-000000000006', '91100000-0000-4000-8000-000000000002'),
    ('95200000-0000-4000-8000-000000000007', '91100000-0000-4000-8000-000000000001'),
    ('95200000-0000-4000-8000-000000000012', '41000000-0000-4000-8000-000000000003'),
    ('95200000-0000-4000-8000-000000000013', '41000000-0000-4000-8000-000000000002')
ON CONFLICT (food_version_id, allergen_id) DO NOTHING;

INSERT INTO food_restriction (id, food_version_id, condition_id, override_allowed, reason)
VALUES
    ('95300000-0000-4000-8000-000000000001', '95200000-0000-4000-8000-000000000013', NULL, true, 'Năng lượng cao và chứa đậu phộng; chỉ kê lượng nhỏ kèm ghi chú hướng dẫn'),
    ('95300000-0000-4000-8000-000000000002', '95200000-0000-4000-8000-000000000014', '40000000-0000-4000-8000-000000000002', true, 'Hàm lượng natri đáng kể; giới hạn < 1 muỗng cà phê/ngày với bệnh nhân tăng huyết áp'),
    ('95300000-0000-4000-8000-000000000003', '95200000-0000-4000-8000-000000000014', '40000000-0000-4000-8000-000000000004', false, 'Không khuyến nghị cho bệnh nhân bệnh thận mạn giai đoạn tiến triển')
ON CONFLICT (food_version_id, condition_id) WHERE condition_id IS NOT NULL DO NOTHING;

-- 7. Thực đơn mẫu (2 PUBLISHED, 1 IN_REVIEW, 1 REJECTED)
INSERT INTO meal_template (id)
VALUES
    ('96000000-0000-4000-8000-000000000001'),
    ('96000000-0000-4000-8000-000000000002'),
    ('96000000-0000-4000-8000-000000000003'),
    ('96000000-0000-4000-8000-000000000004')
ON CONFLICT (id) DO NOTHING;

INSERT INTO meal_template_version (id, template_id, version_no, name, status, proposed_by, reviewed_by, reviewed_at, review_note)
VALUES
    ('96100000-0000-4000-8000-000000000001', '96000000-0000-4000-8000-000000000001', 1, 'Mẫu Đường huyết cân bằng 1.650 kcal', 'PUBLISHED', '10000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000002', now() - interval '10 days', 'Đã duyệt áp dụng rộng rãi'),
    ('96100000-0000-4000-8000-000000000002', '96000000-0000-4000-8000-000000000002', 1, 'Mẫu DASH giảm natri 1.700 kcal', 'PUBLISHED', '10000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000002', now() - interval '8 days', 'Tối ưu cho tăng huyết áp'),
    ('96100000-0000-4000-8000-000000000003', '96000000-0000-4000-8000-000000000003', 1, 'Mẫu Đái tháo đường thai kỳ 2.000 kcal', 'IN_REVIEW', '90000000-0000-4000-8000-000000000002', NULL, NULL, NULL),
    ('96100000-0000-4000-8000-000000000004', '96000000-0000-4000-8000-000000000004', 1, 'Mẫu Giảm cân nhanh 1.200 kcal', 'REJECTED', '10000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000002', now() - interval '5 days', 'Mức năng lượng quá thấp cho ngoại trú')
ON CONFLICT (template_id, version_no) DO NOTHING;

INSERT INTO meal_template_item (id, template_version_id, day_offset, slot, food_version_id, quantity, unit)
VALUES
    ('96200000-0000-4000-8000-000000000001', '96100000-0000-4000-8000-000000000001', 0, 'BREAKFAST', '95200000-0000-4000-8000-000000000001', 250, 'G'),
    ('96200000-0000-4000-8000-000000000002', '96100000-0000-4000-8000-000000000001', 0, 'LUNCH', '52000000-0000-4000-8000-000000000001', 150, 'G'),
    ('96200000-0000-4000-8000-000000000003', '96100000-0000-4000-8000-000000000001', 0, 'LUNCH', '52000000-0000-4000-8000-000000000002', 120, 'G'),
    ('96200000-0000-4000-8000-000000000004', '96100000-0000-4000-8000-000000000001', 0, 'LUNCH', '52000000-0000-4000-8000-000000000003', 150, 'G'),
    ('96200000-0000-4000-8000-000000000005', '96100000-0000-4000-8000-000000000001', 0, 'DINNER', '95200000-0000-4000-8000-000000000006', 200, 'G'),
    ('96200000-0000-4000-8000-000000000006', '96100000-0000-4000-8000-000000000002', 0, 'BREAKFAST', '95200000-0000-4000-8000-000000000003', 150, 'G'),
    ('96200000-0000-4000-8000-000000000007', '96100000-0000-4000-8000-000000000002', 0, 'LUNCH', '95200000-0000-4000-8000-000000000004', 120, 'G'),
    ('96200000-0000-4000-8000-000000000008', '96100000-0000-4000-8000-000000000002', 0, 'LUNCH', '95200000-0000-4000-8000-000000000008', 250, 'ML'),
    ('96200000-0000-4000-8000-000000000009', '96100000-0000-4000-8000-000000000002', 0, 'PM_SNACK', '95200000-0000-4000-8000-000000000012', 100, 'G'),
    ('96200000-0000-4000-8000-000000000010', '96100000-0000-4000-8000-000000000003', 0, 'BREAKFAST', '95200000-0000-4000-8000-000000000002', 60, 'G'),
    ('96200000-0000-4000-8000-000000000011', '96100000-0000-4000-8000-000000000003', 0, 'AM_SNACK', '95200000-0000-4000-8000-000000000012', 100, 'G'),
    ('96200000-0000-4000-8000-000000000012', '96100000-0000-4000-8000-000000000003', 0, 'LUNCH', '95200000-0000-4000-8000-000000000004', 120, 'G')
ON CONFLICT (id) DO NOTHING;

-- 8. Ngưỡng cảnh báo Đỏ bổ sung (bệnh lý, cá nhân, đã ngừng)
INSERT INTO threshold_rule (id, code, version_no, kind, unit, context_code, patient_id, condition_id, condition_priority,
                            status, effective_from, effective_until, approved_by, approved_at)
VALUES
    ('97000000-0000-4000-8000-000000000001', 'BP_COND_HYPERTENSION', 1, 'BP', 'MMHG', 'RESTING', NULL, '40000000-0000-4000-8000-000000000002', 1,
     'APPROVED', now() - interval '20 days', NULL, '10000000-0000-4000-8000-000000000002', now() - interval '20 days'),
    ('97000000-0000-4000-8000-000000000002', 'GLUCOSE_PAT_BENHNHAN5', 1, 'GLUCOSE', 'MMOL_L', 'FASTING', '90000000-0000-4000-8000-000000000005', NULL, NULL,
     'APPROVED', now() - interval '9 days', NULL, '10000000-0000-4000-8000-000000000002', now() - interval '9 days'),
    ('97000000-0000-4000-8000-000000000003', 'BP_OLD_2025', 1, 'BP', 'MMHG', 'RESTING', NULL, NULL, NULL,
     'RETIRED', now() - interval '365 days', now() - interval '60 days', '10000000-0000-4000-8000-000000000002', now() - interval '365 days')
ON CONFLICT (code, version_no) DO NOTHING;

INSERT INTO threshold_clause (id, rule_id, operand, comparison, limit_value)
VALUES
    ('97100000-0000-4000-8000-000000000001', '97000000-0000-4000-8000-000000000001', 'SYSTOLIC', 'GE', 135.000),
    ('97100000-0000-4000-8000-000000000002', '97000000-0000-4000-8000-000000000001', 'DIASTOLIC', 'GE', 85.000),
    ('97100000-0000-4000-8000-000000000003', '97000000-0000-4000-8000-000000000002', 'GLUCOSE', 'GE', 6.500),
    ('97100000-0000-4000-8000-000000000004', '97000000-0000-4000-8000-000000000003', 'SYSTOLIC', 'GE', 150.000)
ON CONFLICT (rule_id, operand, comparison) DO NOTHING;

-- 9. Phiếu thực đơn đa dạng (ISSUED + RESTRICTED, DRAFT, ISSUED 2 phiên bản, EXPIRED + review, ISSUED + ALLERGY_REVIEW, STOPPED_EARLY)
DO $$
DECLARE
    v_today date := (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date;
    v_offset int;
    v_date date;
    v_day_id uuid;
BEGIN
    -- 9A. benhnhan4: ISSUED 14 ngày có món hạn chế (Nước tương ít muối) đã ký RESTRICTED
    IF NOT EXISTS (SELECT 1 FROM prescription WHERE id = '98000000-0000-4000-8000-000000000004') THEN
        INSERT INTO prescription (id, patient_id, assignment_id, created_by, period_start, period_end, status)
        VALUES ('98000000-0000-4000-8000-000000000004', '90000000-0000-4000-8000-000000000004', '93000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000003', v_today - 4, v_today + 9, 'ISSUED');

        INSERT INTO prescription_version (id, prescription_id, patient_id, version_no, effective_on, through_date, target_kcal, protein_percent, carb_percent, fat_percent, water_ml, avoid_food_notes, patient_instruction, created_by, status)
        VALUES ('98100000-0000-4000-8000-000000000004', '98000000-0000-4000-8000-000000000004', '90000000-0000-4000-8000-000000000004', 1, v_today - 4, v_today + 9, 1750.00, 25.00, 50.00, 25.00, 2200, 'Tránh hải sản có vỏ và bưởi da xanh (tương tác Statin).', 'Ăn nhạt dưới 5 g muối/ngày, đo huyết áp sáng và tối.', '10000000-0000-4000-8000-000000000003', 'DRAFT');

        FOR v_offset IN 0..13 LOOP
            v_date := (v_today - 4) + v_offset;
            v_day_id := md5('v6-bn4-day-' || v_offset)::uuid;
            INSERT INTO prescription_day (id, version_id, patient_id, plan_date, note)
            VALUES (v_day_id, '98100000-0000-4000-8000-000000000004', '90000000-0000-4000-8000-000000000004', v_date, 'Thực đơn DASH giảm natri');
            INSERT INTO prescription_item (id, day_id, slot, food_version_id, quantity, unit, warning_code, warning_reason, patient_instruction, override_by, override_at)
            VALUES
                (md5('v6-bn4-b1-' || v_offset)::uuid, v_day_id, 'BREAKFAST', '95200000-0000-4000-8000-000000000001', 250, 'G', NULL, NULL, NULL, NULL, NULL),
                (md5('v6-bn4-l1-' || v_offset)::uuid, v_day_id, 'LUNCH', '52000000-0000-4000-8000-000000000001', 200, 'G', NULL, NULL, NULL, NULL, NULL),
                (md5('v6-bn4-l2-' || v_offset)::uuid, v_day_id, 'LUNCH', '95200000-0000-4000-8000-000000000004', 150, 'G', NULL, NULL, NULL, NULL, NULL),
                (md5('v6-bn4-l3-' || v_offset)::uuid, v_day_id, 'LUNCH', '95200000-0000-4000-8000-000000000014', 5, 'ML', 'RESTRICTED', 'Bệnh nhân tăng huyết áp độ II', 'Chỉ chấm tối đa 5 ml/bữa trưa, không chan nước tương.', '10000000-0000-4000-8000-000000000003', now() - interval '4 days'),
                (md5('v6-bn4-d1-' || v_offset)::uuid, v_day_id, 'DINNER', '95200000-0000-4000-8000-000000000006', 200, 'G', NULL, NULL, NULL, NULL, NULL),
                (md5('v6-bn4-d2-' || v_offset)::uuid, v_day_id, 'DINNER', '95200000-0000-4000-8000-000000000008', 250, 'ML', NULL, NULL, NULL, NULL, NULL);
            INSERT INTO applied_prescription_day (patient_id, plan_date, day_id)
            VALUES ('90000000-0000-4000-8000-000000000004', v_date, v_day_id) ON CONFLICT DO NOTHING;
        END LOOP;

        UPDATE prescription_version SET status = 'PUBLISHED', published_by = '10000000-0000-4000-8000-000000000003', published_at = now() - interval '4 days'
        WHERE id = '98100000-0000-4000-8000-000000000004';
    END IF;

    -- 9B. benhnhan5: DRAFT 10 ngày chưa ban hành (cho bacsi1 test kê món/tương tác Warfarin/áp dụng mẫu)
    IF NOT EXISTS (SELECT 1 FROM prescription WHERE id = '98000000-0000-4000-8000-000000000005') THEN
        INSERT INTO prescription (id, patient_id, assignment_id, created_by, period_start, period_end, status)
        VALUES ('98000000-0000-4000-8000-000000000005', '90000000-0000-4000-8000-000000000005', '93000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000003', v_today + 1, v_today + 10, 'DRAFT');

        INSERT INTO prescription_version (id, prescription_id, patient_id, version_no, effective_on, through_date, target_kcal, protein_percent, carb_percent, fat_percent, water_ml, avoid_food_notes, patient_instruction, created_by, status)
        VALUES ('98100000-0000-4000-8000-000000000005', '98000000-0000-4000-8000-000000000005', '90000000-0000-4000-8000-000000000005', 1, v_today + 1, v_today + 10, 1550.00, 20.00, 50.00, 30.00, 1800, 'Kiểm soát Vitamin K đều đặn do dùng Warfarin; tránh đậu phộng.', 'Phiếu nháp đang rà soát tương tác thuốc.', '10000000-0000-4000-8000-000000000003', 'DRAFT');

        v_day_id := md5('v6-bn5-draft-day-0')::uuid;
        INSERT INTO prescription_day (id, version_id, patient_id, plan_date, note)
        VALUES (v_day_id, '98100000-0000-4000-8000-000000000005', '90000000-0000-4000-8000-000000000005', v_today + 1, 'Ngày đầu mẫu nháp');
        INSERT INTO prescription_item (id, day_id, slot, food_version_id, quantity, unit)
        VALUES
            (md5('v6-bn5-b1')::uuid, v_day_id, 'BREAKFAST', '95200000-0000-4000-8000-000000000001', 200, 'G'),
            (md5('v6-bn5-l1')::uuid, v_day_id, 'LUNCH', '52000000-0000-4000-8000-000000000003', 100, 'G');
    END IF;

    -- 9C. benhnhan6: ISSUED 2 phiên bản (v1 gốc + v2 điều chỉnh giữa kỳ)
    IF NOT EXISTS (SELECT 1 FROM prescription WHERE id = '98000000-0000-4000-8000-000000000006') THEN
        INSERT INTO prescription (id, patient_id, assignment_id, created_by, period_start, period_end, status)
        VALUES ('98000000-0000-4000-8000-000000000006', '90000000-0000-4000-8000-000000000006', '93000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000004', v_today - 6, v_today + 7, 'ISSUED');

        INSERT INTO prescription_version (id, prescription_id, patient_id, version_no, effective_on, through_date, target_kcal, protein_percent, carb_percent, fat_percent, water_ml, patient_instruction, created_by, status)
        VALUES ('98100000-0000-4000-8000-000000000006', '98000000-0000-4000-8000-000000000006', '90000000-0000-4000-8000-000000000006', 1, v_today - 6, v_today + 7, 1900.00, 30.00, 45.00, 25.00, 2500, 'Phiên bản đầu tập trung cắt tinh bột tinh chế.', '10000000-0000-4000-8000-000000000004', 'DRAFT');

        FOR v_offset IN 0..13 LOOP
            v_date := (v_today - 6) + v_offset;
            v_day_id := md5('v6-bn6-v1-day-' || v_offset)::uuid;
            INSERT INTO prescription_day (id, version_id, patient_id, plan_date, note)
            VALUES (v_day_id, '98100000-0000-4000-8000-000000000006', '90000000-0000-4000-8000-000000000006', v_date, 'Kế hoạch giảm cân v1');
            INSERT INTO prescription_item (id, day_id, slot, food_version_id, quantity, unit)
            VALUES
                (md5('v6-bn6-v1-b1-' || v_offset)::uuid, v_day_id, 'BREAKFAST', '95200000-0000-4000-8000-000000000003', 150, 'G'),
                (md5('v6-bn6-v1-l1-' || v_offset)::uuid, v_day_id, 'LUNCH', '52000000-0000-4000-8000-000000000002', 200, 'G'),
                (md5('v6-bn6-v1-d1-' || v_offset)::uuid, v_day_id, 'DINNER', '95200000-0000-4000-8000-000000000006', 200, 'G');
            INSERT INTO applied_prescription_day (patient_id, plan_date, day_id)
            VALUES ('90000000-0000-4000-8000-000000000006', v_date, v_day_id) ON CONFLICT DO NOTHING;
        END LOOP;
        UPDATE prescription_version SET status = 'PUBLISHED', published_by = '10000000-0000-4000-8000-000000000004', published_at = now() - interval '6 days'
        WHERE id = '98100000-0000-4000-8000-000000000006';

        -- v2 điều chỉnh giữa kỳ từ ngày mai đến cuối kỳ
        INSERT INTO prescription_version (id, prescription_id, patient_id, version_no, effective_on, through_date, target_kcal, protein_percent, carb_percent, fat_percent, water_ml, change_reason, copied_from, patient_instruction, created_by, status)
        VALUES ('98100000-0000-4000-8000-000000000016', '98000000-0000-4000-8000-000000000006', '90000000-0000-4000-8000-000000000006', 2, v_today + 1, v_today + 7, 1750.00, 30.00, 40.00, 30.00, 2600, 'Điều chỉnh giảm 150 kcal do đường huyết sau ăn 2h tăng', '98100000-0000-4000-8000-000000000006', 'Tăng đạm nạc, hạn chế trái cây ngọt buổi tối.', '10000000-0000-4000-8000-000000000004', 'DRAFT');

        FOR v_offset IN 0..6 LOOP
            v_date := (v_today + 1) + v_offset;
            v_day_id := md5('v6-bn6-v2-day-' || v_offset)::uuid;
            INSERT INTO prescription_day (id, version_id, patient_id, plan_date, note)
            VALUES (v_day_id, '98100000-0000-4000-8000-000000000016', '90000000-0000-4000-8000-000000000006', v_date, 'Điều chỉnh giảm cân v2');
            INSERT INTO prescription_item (id, day_id, slot, food_version_id, quantity, unit)
            VALUES
                (md5('v6-bn6-v2-b1-' || v_offset)::uuid, v_day_id, 'BREAKFAST', '95200000-0000-4000-8000-000000000001', 200, 'G'),
                (md5('v6-bn6-v2-l1-' || v_offset)::uuid, v_day_id, 'LUNCH', '95200000-0000-4000-8000-000000000004', 150, 'G'),
                (md5('v6-bn6-v2-d1-' || v_offset)::uuid, v_day_id, 'DINNER', '95200000-0000-4000-8000-000000000008', 250, 'ML');
            INSERT INTO applied_prescription_day (patient_id, plan_date, day_id)
            VALUES ('90000000-0000-4000-8000-000000000006', v_date, v_day_id)
            ON CONFLICT (patient_id, plan_date) DO UPDATE SET day_id = EXCLUDED.day_id;
        END LOOP;
        UPDATE prescription_version SET status = 'PUBLISHED', published_by = '10000000-0000-4000-8000-000000000004', published_at = now() - interval '1 day'
        WHERE id = '98100000-0000-4000-8000-000000000016';
    END IF;

    -- 9D. benhnhan7: Phiếu cũ EXPIRED + treatment_review, và Phiếu mới ISSUED chứa ALLERGY_REVIEW
    IF NOT EXISTS (SELECT 1 FROM prescription WHERE id = '98000000-0000-4000-8000-000000000007') THEN
        INSERT INTO prescription (id, patient_id, assignment_id, created_by, period_start, period_end, status)
        VALUES ('98000000-0000-4000-8000-000000000007', '90000000-0000-4000-8000-000000000007', '93000000-0000-4000-8000-000000000007', '90000000-0000-4000-8000-000000000002', v_today - 21, v_today - 12, 'EXPIRED');

        INSERT INTO prescription_version (id, prescription_id, patient_id, version_no, effective_on, through_date, target_kcal, protein_percent, carb_percent, fat_percent, water_ml, created_by, status)
        VALUES ('98100000-0000-4000-8000-000000000007', '98000000-0000-4000-8000-000000000007', '90000000-0000-4000-8000-000000000007', 1, v_today - 21, v_today - 12, 1950.00, 25.00, 45.00, 30.00, 2200, '90000000-0000-4000-8000-000000000002', 'DRAFT');

        FOR v_offset IN 0..9 LOOP
            v_date := (v_today - 21) + v_offset;
            v_day_id := md5('v6-bn7-old-day-' || v_offset)::uuid;
            INSERT INTO prescription_day (id, version_id, patient_id, plan_date)
            VALUES (v_day_id, '98100000-0000-4000-8000-000000000007', '90000000-0000-4000-8000-000000000007', v_date);
            INSERT INTO prescription_item (id, day_id, slot, food_version_id, quantity, unit)
            VALUES (md5('v6-bn7-old-l1-' || v_offset)::uuid, v_day_id, 'LUNCH', '52000000-0000-4000-8000-000000000001', 150, 'G');
        END LOOP;
        UPDATE prescription_version SET status = 'PUBLISHED', published_by = '90000000-0000-4000-8000-000000000002', published_at = now() - interval '21 days'
        WHERE id = '98100000-0000-4000-8000-000000000007';

        INSERT INTO treatment_review (id, prescription_id, patient_id, reviewed_by, outcome_summary, next_step_guidance, follow_up_recommended, reviewed_at)
        VALUES ('98200000-0000-4000-8000-000000000001', '98000000-0000-4000-8000-000000000007', '90000000-0000-4000-8000-000000000007', '90000000-0000-4000-8000-000000000002',
                'Đường huyết lúc đói duy trì ổn định dưới 5,3 mmol/L suốt đợt 1.', 'Tăng nhẹ năng lượng lên 2.000 kcal cho giai đoạn tam cá nguyệt thứ 3.', true, now() - interval '11 days')
        ON CONFLICT (prescription_id) DO NOTHING;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM prescription WHERE id = '98000000-0000-4000-8000-000000000017') THEN
        INSERT INTO prescription (id, patient_id, assignment_id, created_by, period_start, period_end, status)
        VALUES ('98000000-0000-4000-8000-000000000017', '90000000-0000-4000-8000-000000000007', '93000000-0000-4000-8000-000000000007', '90000000-0000-4000-8000-000000000002', v_today - 2, v_today + 11, 'ISSUED');

        INSERT INTO prescription_version (id, prescription_id, patient_id, version_no, effective_on, through_date, target_kcal, protein_percent, carb_percent, fat_percent, water_ml, patient_instruction, created_by, status)
        VALUES ('98100000-0000-4000-8000-000000000017', '98000000-0000-4000-8000-000000000017', '90000000-0000-4000-8000-000000000007', 1, v_today - 2, v_today + 11, 2000.00, 25.00, 45.00, 30.00, 2300, 'Chia 3 bữa chính + 2 bữa phụ để tránh tăng đường huyết sau ăn.', '90000000-0000-4000-8000-000000000002', 'DRAFT');

        FOR v_offset IN 0..13 LOOP
            v_date := (v_today - 2) + v_offset;
            v_day_id := md5('v6-bn7-new-day-' || v_offset)::uuid;
            INSERT INTO prescription_day (id, version_id, patient_id, plan_date, note)
            VALUES (v_day_id, '98100000-0000-4000-8000-000000000017', '90000000-0000-4000-8000-000000000007', v_date, 'Thực đơn thai kỳ đợt 2');
            INSERT INTO prescription_item (id, day_id, slot, food_version_id, quantity, unit, warning_code, warning_reason, patient_instruction, override_by, override_at)
            VALUES
                (md5('v6-bn7-new-b1-' || v_offset)::uuid, v_day_id, 'BREAKFAST', '95200000-0000-4000-8000-000000000002', 1, 'LÁT', 'ALLERGY_REVIEW', 'Nhạy cảm gluten mức độ nhẹ (NON_CRITICAL)', 'Chỉ dùng 1 lát mỗi sáng, theo dõi đầy bụng và ngưng ngay nếu khó chịu.', '90000000-0000-4000-8000-000000000002', now() - interval '2 days'),
                (md5('v6-bn7-new-a1-' || v_offset)::uuid, v_day_id, 'AM_SNACK', '95200000-0000-4000-8000-000000000012', 1, 'HŨ', NULL, NULL, NULL, NULL, NULL),
                (md5('v6-bn7-new-l1-' || v_offset)::uuid, v_day_id, 'LUNCH', '95200000-0000-4000-8000-000000000004', 120, 'G', NULL, NULL, NULL, NULL, NULL),
                (md5('v6-bn7-new-d1-' || v_offset)::uuid, v_day_id, 'DINNER', '52000000-0000-4000-8000-000000000002', 120, 'G', NULL, NULL, NULL, NULL, NULL);
            INSERT INTO applied_prescription_day (patient_id, plan_date, day_id)
            VALUES ('90000000-0000-4000-8000-000000000007', v_date, v_day_id) ON CONFLICT DO NOTHING;
        END LOOP;
        UPDATE prescription_version SET status = 'PUBLISHED', published_by = '90000000-0000-4000-8000-000000000002', published_at = now() - interval '2 days'
        WHERE id = '98100000-0000-4000-8000-000000000017';
    END IF;

    -- 9E. benhnhan12: Phiếu STOPPED_EARLY
    IF NOT EXISTS (SELECT 1 FROM prescription WHERE id = '98000000-0000-4000-8000-000000000012') THEN
        INSERT INTO prescription (id, patient_id, assignment_id, created_by, period_start, period_end, status, closed_by, closed_at, actual_end_date, close_reason)
        VALUES ('98000000-0000-4000-8000-000000000012', '90000000-0000-4000-8000-000000000012', '93000000-0000-4000-8000-000000000012', '90000000-0000-4000-8000-000000000002', v_today - 10, v_today + 3, 'STOPPED_EARLY', '90000000-0000-4000-8000-000000000002', now() - interval '3 days', v_today - 4, 'Bệnh nhân nhập viện điều trị đợt Gout cấp');

        INSERT INTO prescription_version (id, prescription_id, patient_id, version_no, effective_on, through_date, target_kcal, protein_percent, carb_percent, fat_percent, water_ml, created_by, status)
        VALUES ('98100000-0000-4000-8000-000000000012', '98000000-0000-4000-8000-000000000012', '90000000-0000-4000-8000-000000000012', 1, v_today - 10, v_today + 3, 1800.00, 20.00, 55.00, 25.00, 2500, '90000000-0000-4000-8000-000000000002', 'DRAFT');

        FOR v_offset IN 0..6 LOOP
            v_date := (v_today - 10) + v_offset;
            v_day_id := md5('v6-bn12-day-' || v_offset)::uuid;
            INSERT INTO prescription_day (id, version_id, patient_id, plan_date)
            VALUES (v_day_id, '98100000-0000-4000-8000-000000000012', '90000000-0000-4000-8000-000000000012', v_date);
            INSERT INTO prescription_item (id, day_id, slot, food_version_id, quantity, unit)
            VALUES (md5('v6-bn12-l1-' || v_offset)::uuid, v_day_id, 'LUNCH', '95200000-0000-4000-8000-000000000006', 150, 'G');
        END LOOP;
        UPDATE prescription_version SET status = 'PUBLISHED', published_by = '90000000-0000-4000-8000-000000000002', published_at = now() - interval '10 days'
        WHERE id = '98100000-0000-4000-8000-000000000012';
    END IF;
END $$;

-- 10. Nhật ký ăn uống, đánh giá calo, Cảnh báo Vàng & yêu cầu hiệu chỉnh sau 48h
DO $$
DECLARE
    v_today date := (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date;
    v_i int;
    v_d date;
    v_cal_id uuid;
BEGIN
    -- benhnhan1: hôm qua SUBMITTED (đạt) + hôm nay DRAFT (750 ml nước)
    INSERT INTO daily_journal (patient_id, journal_date, state, submitted_at)
    VALUES
        ('10000000-0000-4000-8000-000000000005', v_today - 1, 'SUBMITTED', now() - interval '12 hours'),
        ('10000000-0000-4000-8000-000000000005', v_today, 'DRAFT', NULL)
    ON CONFLICT (patient_id, journal_date) DO NOTHING;

    INSERT INTO journal_meal (patient_id, journal_date, slot, outcome)
    VALUES
        ('10000000-0000-4000-8000-000000000005', v_today - 1, 'BREAKFAST', 'AS_PLANNED'),
        ('10000000-0000-4000-8000-000000000005', v_today - 1, 'LUNCH', 'AS_PLANNED'),
        ('10000000-0000-4000-8000-000000000005', v_today - 1, 'DINNER', 'AS_PLANNED'),
        ('10000000-0000-4000-8000-000000000005', v_today, 'BREAKFAST', 'AS_PLANNED')
    ON CONFLICT DO NOTHING;

    INSERT INTO journal_item (id, patient_id, journal_date, slot, food_version_id, food_name, quantity, unit, kcal, protein_g, carb_g, fat_g, sodium_mg)
    VALUES
        ('99000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000005', v_today - 1, 'BREAKFAST', '52000000-0000-4000-8000-000000000001', 'Cơm gạo lứt hấp', 200, 'G', 222, 5.2, 46, 1.8, 10),
        ('99000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000005', v_today - 1, 'LUNCH', '52000000-0000-4000-8000-000000000002', 'Ức gà áp chảo ít dầu', 250, 'G', 412.5, 77.5, 0, 9, 185),
        ('99000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000005', v_today - 1, 'DINNER', '95200000-0000-4000-8000-000000000004', 'Cá hồi áp chảo chanh dây', 200, 'G', 416, 40.8, 0, 26.8, 118),
        ('99000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000005', v_today - 1, 'DINNER', '52000000-0000-4000-8000-000000000001', 'Cơm gạo lứt hấp', 400, 'G', 444, 10.4, 92, 3.6, 20),
        ('99000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000005', v_today, 'BREAKFAST', '52000000-0000-4000-8000-000000000001', 'Cơm gạo lứt hấp', 150, 'G', 166.5, 3.9, 34.5, 1.35, 7.5)
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO journal_water (id, patient_id, journal_date, quantity_ml)
    VALUES
        ('99100000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000005', v_today - 1, 1800),
        ('99100000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000005', v_today, 750)
    ON CONFLICT (id) DO NOTHING;

    IF NOT EXISTS (SELECT 1 FROM calorie_assessment WHERE id = '99200000-0000-4000-8000-000000000001') THEN
        INSERT INTO calorie_assessment (id, patient_id, journal_date, state, actual_kcal, target_kcal, reason)
        VALUES ('99200000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000005', v_today - 1, 'WITHIN_TARGET', 1494.5, 1650.0, 'Đạt trong biên độ ±15%');
    END IF;

    -- benhnhan4: 4 ngày SUBMITTED, có ngày lệch > 15% sinh Cảnh báo Vàng YELLOW_CALORIE
    FOR v_i IN 1..4 LOOP
        v_d := v_today - v_i;
        INSERT INTO daily_journal (patient_id, journal_date, state, submitted_at)
        VALUES ('90000000-0000-4000-8000-000000000004', v_d, 'SUBMITTED', now() - (v_i || ' days')::interval + interval '18 hours')
        ON CONFLICT DO NOTHING;
        INSERT INTO journal_meal (patient_id, journal_date, slot, outcome)
        VALUES ('90000000-0000-4000-8000-000000000004', v_d, 'LUNCH', CASE WHEN v_i = 2 THEN 'DIFFERENT' ELSE 'AS_PLANNED' END)
        ON CONFLICT DO NOTHING;
        INSERT INTO journal_item (id, patient_id, journal_date, slot, food_version_id, food_name, quantity, unit, kcal, protein_g, carb_g, fat_g, sodium_mg)
        VALUES (md5('v6-bn4-ji-' || v_i)::uuid, '90000000-0000-4000-8000-000000000004', v_d, 'LUNCH', '95200000-0000-4000-8000-000000000004', 'Cá hồi áp chảo chanh dây', CASE WHEN v_i = 2 THEN 300 ELSE 150 END, 'G', CASE WHEN v_i = 2 THEN 2250 ELSE 1720 END, 60, 140, 50, 900)
        ON CONFLICT (id) DO NOTHING;
        INSERT INTO journal_water (id, patient_id, journal_date, quantity_ml)
        VALUES (md5('v6-bn4-jw-' || v_i)::uuid, '90000000-0000-4000-8000-000000000004', v_d, 2000)
        ON CONFLICT (id) DO NOTHING;

        v_cal_id := md5('v6-bn4-cal-' || v_i)::uuid;
        IF NOT EXISTS (SELECT 1 FROM calorie_assessment WHERE id = v_cal_id) THEN
            INSERT INTO calorie_assessment (id, patient_id, journal_date, state, actual_kcal, target_kcal, reason)
            VALUES (v_cal_id, '90000000-0000-4000-8000-000000000004', v_d,
                    CASE WHEN v_i = 2 THEN 'YELLOW' ELSE 'WITHIN_TARGET' END,
                    CASE WHEN v_i = 2 THEN 2250 ELSE 1720 END, 1750,
                    CASE WHEN v_i = 2 THEN 'Vượt 28,6% so với mục tiêu 1.750 kcal' ELSE 'Đạt mục tiêu năng lượng' END);
            IF v_i = 2 THEN
                INSERT INTO alert (id, patient_id, assignment_id, type, calorie_assessment_id, journal_date, occurred_at, status)
                VALUES ('9a000000-0000-4000-8000-000000000010', '90000000-0000-4000-8000-000000000004', '93000000-0000-4000-8000-000000000004', 'YELLOW_CALORIE', v_cal_id, v_d, now() - interval '2 days', 'OPEN')
                ON CONFLICT DO NOTHING;
            END IF;
        END IF;
    END LOOP;

    -- benhnhan6: 5 ngày nhật ký SUBMITTED liên tiếp
    FOR v_i IN 1..5 LOOP
        v_d := v_today - v_i;
        INSERT INTO daily_journal (patient_id, journal_date, state, submitted_at)
        VALUES ('90000000-0000-4000-8000-000000000006', v_d, 'SUBMITTED', now() - (v_i || ' days')::interval + interval '19 hours')
        ON CONFLICT DO NOTHING;
        INSERT INTO journal_meal (patient_id, journal_date, slot, outcome)
        VALUES ('90000000-0000-4000-8000-000000000006', v_d, 'LUNCH', 'AS_PLANNED')
        ON CONFLICT DO NOTHING;
        INSERT INTO journal_item (id, patient_id, journal_date, slot, food_version_id, food_name, quantity, unit, kcal, protein_g, carb_g, fat_g, sodium_mg)
        VALUES (md5('v6-bn6-ji-' || v_i)::uuid, '90000000-0000-4000-8000-000000000006', v_d, 'LUNCH', '52000000-0000-4000-8000-000000000002', 'Ức gà áp chảo ít dầu', 200, 'G', 1800 + (v_i * 15), 110, 175, 48, 820)
        ON CONFLICT (id) DO NOTHING;
        INSERT INTO journal_water (id, patient_id, journal_date, quantity_ml)
        VALUES (md5('v6-bn6-jw-' || v_i)::uuid, '90000000-0000-4000-8000-000000000006', v_d, 2300)
        ON CONFLICT (id) DO NOTHING;
    END LOOP;

    -- benhnhan5: 2 yêu cầu hiệu chỉnh sau 48h (1 OPEN, 1 APPROVED)
    INSERT INTO journal_correction_request (id, patient_id, journal_date, patient_reason, proposed_change, created_at, status, reviewed_by, reviewed_at, response)
    VALUES
        ('99300000-0000-4000-8000-000000000001', '90000000-0000-4000-8000-000000000005', v_today - 4,
         'Nhập nhầm 150 g cơm thành 450 g nên tổng calo bị vọt cao.', '{"slot":"LUNCH","foodName":"Cơm gạo lứt hấp","oldQuantity":450,"newQuantity":150,"unit":"G"}'::jsonb,
         now() - interval '1 day', 'OPEN', NULL, NULL, NULL),
        ('99300000-0000-4000-8000-000000000002', '90000000-0000-4000-8000-000000000005', v_today - 6,
         'Quên bổ sung 1 hũ sữa chua Hy Lạp bữa phụ chiều.', '{"slot":"PM_SNACK","foodName":"Sữa chua Hy Lạp không đường","quantity":100,"unit":"G"}'::jsonb,
         now() - interval '3 days', 'APPROVED', '10000000-0000-4000-8000-000000000003', now() - interval '2 days', 'Đã xác nhận và cập nhật nhật ký lịch sử.')
    ON CONFLICT (id) DO NOTHING;
END $$;

-- 11. Sinh hiệu đa dạng (chuỗi cân nặng/BMI giảm dần, replaces_id, mg/dL & mmol/L) & Cảnh báo Đỏ (đủ SLA states)
INSERT INTO vital_measurement (id, patient_id, kind, measured_at, entered_at, unit, context_code, value_1, value_2, recorded_height_cm, replaces_id)
VALUES
    -- benhnhan6: chuỗi 5 mốc cân nặng giảm dần + 1 bản ghi replaces_id
    ('9a100000-0000-4000-8000-000000000001', '90000000-0000-4000-8000-000000000006', 'WEIGHT', now() - interval '28 days', now() - interval '28 days', 'KG', 'MORNING', 91.50, NULL, 173.00, NULL),
    ('9a100000-0000-4000-8000-000000000002', '90000000-0000-4000-8000-000000000006', 'WEIGHT', now() - interval '21 days', now() - interval '21 days', 'KG', 'MORNING', 90.40, NULL, 173.00, NULL),
    ('9a100000-0000-4000-8000-000000000003', '90000000-0000-4000-8000-000000000006', 'WEIGHT', now() - interval '14 days', now() - interval '14 days', 'KG', 'MORNING', 89.20, NULL, 173.00, NULL),
    ('9a100000-0000-4000-8000-000000000004', '90000000-0000-4000-8000-000000000006', 'WEIGHT', now() - interval '7 days', now() - interval '7 days', 'KG', 'MORNING', 89.80, NULL, 173.00, NULL),
    ('9a100000-0000-4000-8000-000000000005', '90000000-0000-4000-8000-000000000006', 'WEIGHT', now() - interval '7 days', now() - interval '6 days', 'KG', 'MORNING', 88.30, NULL, 173.00, '9a100000-0000-4000-8000-000000000004'),
    ('9a100000-0000-4000-8000-000000000006', '90000000-0000-4000-8000-000000000006', 'WEIGHT', now() - interval '1 day', now() - interval '1 day', 'KG', 'MORNING', 87.40, NULL, 173.00, NULL),
    -- benhnhan1: cân nặng & đường huyết bình thường (gồm 1 lần nhập bằng MG_DL)
    ('9a100000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000005', 'WEIGHT', now() - interval '10 days', now() - interval '10 days', 'KG', 'MORNING', 74.50, NULL, 170.00, NULL),
    ('9a100000-0000-4000-8000-000000000008', '10000000-0000-4000-8000-000000000005', 'WEIGHT', now() - interval '2 days', now() - interval '2 days', 'KG', 'MORNING', 73.60, NULL, 170.00, NULL),
    ('9a100000-0000-4000-8000-000000000009', '10000000-0000-4000-8000-000000000005', 'GLUCOSE', now() - interval '1 day', now() - interval '1 day', 'MG_DL', 'FASTING', 112.00, NULL, NULL, NULL),
    -- benhnhan4: Huyết áp 165/102 -> Cảnh báo Đỏ OPEN trong SLA (20 phút trước)
    ('9a100000-0000-4000-8000-000000000010', '90000000-0000-4000-8000-000000000004', 'BP', now() - interval '20 minutes', now() - interval '20 minutes', 'MMHG', 'RESTING', 165.00, 102.00, NULL, NULL),
    -- benhnhan5: Đường huyết lúc đói 13.4 mmol/L -> Cảnh báo Đỏ OPEN quá SLA (4 giờ trước)
    ('9a100000-0000-4000-8000-000000000011', '90000000-0000-4000-8000-000000000005', 'GLUCOSE', now() - interval '4 hours', now() - interval '4 hours', 'MMOL_L', 'FASTING', 13.40, NULL, NULL, NULL),
    -- benhnhan6: ĐH sau ăn 2h 11.8 mmol/L -> ACKNOWLEDGED
    ('9a100000-0000-4000-8000-000000000012', '90000000-0000-4000-8000-000000000006', 'GLUCOSE', now() - interval '50 minutes', now() - interval '50 minutes', 'MMOL_L', 'POST_MEAL_2H', 11.80, NULL, NULL, NULL),
    -- benhnhan6: Hạ ĐH 3.2 mmol/L -> RESOLVED trong SLA
    ('9a100000-0000-4000-8000-000000000013', '90000000-0000-4000-8000-000000000006', 'GLUCOSE', now() - interval '3 days', now() - interval '3 days', 'MMOL_L', 'FASTING', 3.20, NULL, NULL, NULL)
ON CONFLICT (id) DO NOTHING;

INSERT INTO vital_assessment (id, measurement_id, patient_id, rule_id, state, matched_values, assessed_at)
VALUES
    ('9a200000-0000-4000-8000-000000000001', '9a100000-0000-4000-8000-000000000010', '90000000-0000-4000-8000-000000000004', '97000000-0000-4000-8000-000000000001', 'RED', '{"SYSTOLIC":165,"DIASTOLIC":102}'::jsonb, now() - interval '20 minutes'),
    ('9a200000-0000-4000-8000-000000000002', '9a100000-0000-4000-8000-000000000011', '90000000-0000-4000-8000-000000000005', '97000000-0000-4000-8000-000000000002', 'RED', '{"GLUCOSE":13.4}'::jsonb, now() - interval '4 hours'),
    ('9a200000-0000-4000-8000-000000000003', '9a100000-0000-4000-8000-000000000012', '90000000-0000-4000-8000-000000000006', '60000000-0000-4000-8000-000000000003', 'RED', '{"GLUCOSE":11.8}'::jsonb, now() - interval '50 minutes'),
    ('9a200000-0000-4000-8000-000000000004', '9a100000-0000-4000-8000-000000000013', '90000000-0000-4000-8000-000000000006', '60000000-0000-4000-8000-000000000002', 'RED', '{"GLUCOSE":3.2}'::jsonb, now() - interval '3 days')
ON CONFLICT (id) DO NOTHING;

DO $$
DECLARE
    v_t1 timestamptz := now() - interval '20 minutes';
    v_t2 timestamptz := now() - interval '4 hours';
    v_t3 timestamptz := now() - interval '50 minutes';
    v_t4 timestamptz := now() - interval '3 days';
BEGIN
    INSERT INTO alert (id, patient_id, assignment_id, type, vital_assessment_id, occurred_at, acknowledged_at, acknowledged_by, resolved_at, resolved_by, resolution, status, acknowledge_due_at, resolve_due_at)
    VALUES
        ('9a000000-0000-4000-8000-000000000001', '90000000-0000-4000-8000-000000000004', '93000000-0000-4000-8000-000000000004', 'RED_VITAL', '9a200000-0000-4000-8000-000000000001', v_t1, NULL, NULL, NULL, NULL, NULL, 'OPEN', v_t1 + interval '60 minutes', v_t1 + interval '2 hours'),
        ('9a000000-0000-4000-8000-000000000002', '90000000-0000-4000-8000-000000000005', '93000000-0000-4000-8000-000000000005', 'RED_VITAL', '9a200000-0000-4000-8000-000000000002', v_t2, NULL, NULL, NULL, NULL, NULL, 'OPEN', v_t2 + interval '60 minutes', v_t2 + interval '2 hours'),
        ('9a000000-0000-4000-8000-000000000003', '90000000-0000-4000-8000-000000000006', '93000000-0000-4000-8000-000000000006', 'RED_VITAL', '9a200000-0000-4000-8000-000000000003', v_t3, v_t3 + interval '15 minutes', '10000000-0000-4000-8000-000000000004', NULL, NULL, NULL, 'ACKNOWLEDGED', v_t3 + interval '60 minutes', v_t3 + interval '2 hours'),
        ('9a000000-0000-4000-8000-000000000004', '90000000-0000-4000-8000-000000000006', '93000000-0000-4000-8000-000000000006', 'RED_VITAL', '9a200000-0000-4000-8000-000000000004', v_t4, v_t4 + interval '10 minutes', '10000000-0000-4000-8000-000000000004', v_t4 + interval '35 minutes', '10000000-0000-4000-8000-000000000004', 'Đã liên hệ hướng dẫn uống 150 ml nước cam, đo lại sau 15 phút lên 4,8 mmol/L ổn định.', 'RESOLVED', v_t4 + interval '60 minutes', v_t4 + interval '2 hours')
    ON CONFLICT (id) DO NOTHING;
END $$;

INSERT INTO alert_event (id, alert_id, actor_id, kind, payload, occurred_at)
VALUES
    ('9a300000-0000-4000-8000-000000000001', '9a000000-0000-4000-8000-000000000001', NULL, 'CREATED', '{"rule":"BP_COND_HYPERTENSION"}'::jsonb, now() - interval '20 minutes'),
    ('9a300000-0000-4000-8000-000000000002', '9a000000-0000-4000-8000-000000000002', NULL, 'CREATED', '{"rule":"GLUCOSE_PAT_BENHNHAN5"}'::jsonb, now() - interval '4 hours'),
    ('9a300000-0000-4000-8000-000000000003', '9a000000-0000-4000-8000-000000000002', NULL, 'SLA_BREACH', '{"sla":"ack_60m"}'::jsonb, now() - interval '3 hours'),
    ('9a300000-0000-4000-8000-000000000004', '9a000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000004', 'ACKNOWLEDGED', '{}'::jsonb, now() - interval '35 minutes'),
    ('9a300000-0000-4000-8000-000000000005', '9a000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000004', 'RESOLVED', '{}'::jsonb, now() - interval '3 days' + interval '35 minutes')
ON CONFLICT (id) DO NOTHING;

-- 12. Lịch hẹn đa dạng trạng thái
INSERT INTO appointment (id, patient_id, assignment_id, requested_by, request_type, preferred_start, preferred_end, patient_reason, confirmed_start, confirmed_end, confirmed_by, confirmed_doctor_id, status, response, created_at)
VALUES
    ('9b000000-0000-4000-8000-000000000001', '90000000-0000-4000-8000-000000000004', '93000000-0000-4000-8000-000000000004', '90000000-0000-4000-8000-000000000004', 'FOLLOW_UP',
     now() + interval '2 days', now() + interval '2 days' + interval '30 minutes', 'Tái khám kiểm tra huyết áp và thực đơn DASH',
     now() + interval '2 days', now() + interval '2 days' + interval '30 minutes', '10000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000003', 'CONFIRMED', 'Đã xác nhận lịch với BS. Nguyễn Lan Anh.', now() - interval '2 days'),
    ('9b000000-0000-4000-8000-000000000002', '90000000-0000-4000-8000-000000000007', '93000000-0000-4000-8000-000000000007', '90000000-0000-4000-8000-000000000007', 'FOLLOW_UP',
     now() - interval '12 days', now() - interval '12 days' + interval '30 minutes', 'Tổng kết đợt thực đơn thai kỳ 1',
     now() - interval '12 days', now() - interval '12 days' + interval '30 minutes', '10000000-0000-4000-8000-000000000002', '90000000-0000-4000-8000-000000000002', 'COMPLETED', 'Đã khám xong, cấp phiếu đợt 2.', now() - interval '15 days'),
    ('9b000000-0000-4000-8000-000000000003', '90000000-0000-4000-8000-000000000007', '93000000-0000-4000-8000-000000000007', '90000000-0000-4000-8000-000000000007', 'FOLLOW_UP',
     now() + interval '5 days', now() + interval '5 days' + interval '30 minutes', 'Kiểm tra dung nạp bữa phụ mới',
     NULL, NULL, NULL, NULL, 'REQUESTED', NULL, now() - interval '6 hours'),
    ('9b000000-0000-4000-8000-000000000004', '90000000-0000-4000-8000-000000000008', NULL, '90000000-0000-4000-8000-000000000008', 'INITIAL_EXAM',
     now() + interval '3 days', now() + interval '3 days' + interval '45 minutes', 'Khám dinh dưỡng lần đầu cho bệnh Gout',
     NULL, NULL, NULL, NULL, 'REQUESTED', NULL, now() - interval '10 hours'),
    ('9b000000-0000-4000-8000-000000000005', '90000000-0000-4000-8000-000000000012', '93000000-0000-4000-8000-000000000012', '90000000-0000-4000-8000-000000000012', 'CONSULTATION',
     now() + interval '4 days', now() + interval '4 days' + interval '30 minutes', 'Xin tư vấn chế độ ăn sau ra viện',
     NULL, NULL, NULL, NULL, 'NEEDS_INFORMATION', 'Khung giờ bạn chọn đã kín lịch; vui lòng xác nhận nếu có thể chuyển sang 09:30 ngày kế tiếp hoặc gọi quầy lễ tân.', now() - interval '1 day')
ON CONFLICT (id) DO NOTHING;

-- 13. Sự kiện theo dõi tự động (Follow-up events)
INSERT INTO follow_up_event (id, patient_id, assignment_id, prescription_id, event_date, event_type, dedupe_key, state, raised_at)
VALUES
    ('9c000000-0000-4000-8000-000000000001', '90000000-0000-4000-8000-000000000011', '93000000-0000-4000-8000-000000000011', NULL, (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date - 2, 'MISSED_DATA_REMINDER', 'v6-bn11-reminder-day2', NULL, now() - interval '2 days'),
    ('9c000000-0000-4000-8000-000000000002', '90000000-0000-4000-8000-000000000011', '93000000-0000-4000-8000-000000000011', NULL, (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date - 1, 'AUTO_SUSPENDED', 'v6-bn11-auto-suspend', NULL, now() - interval '1 day'),
    ('9c000000-0000-4000-8000-000000000003', '90000000-0000-4000-8000-000000000004', '93000000-0000-4000-8000-000000000004', NULL, (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date - 1, 'JOURNAL_SUBMITTED', 'v6-bn4-submitted-yday', NULL, now() - interval '12 hours'),
    ('9c000000-0000-4000-8000-000000000004', '90000000-0000-4000-8000-000000000005', '93000000-0000-4000-8000-000000000005', NULL, (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date - 1, 'JOURNAL_NOT_SUBMITTED', 'v6-bn5-not-submitted-yday', 'NOT_STARTED', now() - interval '8 hours'),
    ('9c000000-0000-4000-8000-000000000005', '90000000-0000-4000-8000-000000000006', '93000000-0000-4000-8000-000000000006', '98000000-0000-4000-8000-000000000006', (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date, 'PRESCRIPTION_DUE', 'v6-bn6-presc-due', NULL, now() - interval '3 hours')
ON CONFLICT (dedupe_key) DO NOTHING;

-- 14. Tin nhắn hội thoại mẫu (gồm cả tin nhắn hệ thống gắn follow_up_event)
INSERT INTO message (id, conversation_id, sender_id, body, follow_up_event_id, appointment_id, created_at)
VALUES
    ('9d000000-0000-4000-8000-000000000001', '31000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000003', 'Chào anh An, bác sĩ đã ban hành thực đơn 14 ngày kiểm soát đường huyết. Anh nhớ ăn đúng giờ khi dùng Metformin nhé.', NULL, NULL, now() - interval '1 day'),
    ('9d000000-0000-4000-8000-000000000002', '31000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000005', 'Dạ vâng, em cảm ơn bác sĩ. Em đã ăn đúng theo thực đơn hôm qua và thấy khỏe hơn ạ.', NULL, NULL, now() - interval '20 hours'),
    ('9d000000-0000-4000-8000-000000000003', '93100000-0000-4000-8000-000000000004', '90000000-0000-4000-8000-000000000004', 'Bác sĩ ơi sáng nay em hơi nhức đầu, đo huyết áp được 165/102 ạ.', NULL, NULL, now() - interval '18 minutes'),
    ('9d000000-0000-4000-8000-000000000004', '93100000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000003', 'Anh Tuấn nghỉ ngơi yên tĩnh 10 phút rồi đo lại ngay nhé. Nếu kèm đau ngực hoặc khó thở cần gọi 115.', NULL, NULL, now() - interval '12 minutes'),
    ('9d000000-0000-4000-8000-000000000005', '93100000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000004', 'Chúc mừng anh Khoa đã giảm được hơn 4 kg sau 4 tuần! Tôi đã cập nhật v2 giảm thêm 150 kcal từ ngày mai.', NULL, NULL, now() - interval '1 day'),
    ('9d000000-0000-4000-8000-000000000006', '93100000-0000-4000-8000-000000000011', NULL, 'Hệ thống ghi nhận bạn chưa cập nhật dữ liệu trong 4 ngày liên tiếp; ca theo dõi tạm thời chuyển sang Tự động tạm ngưng.', '9c000000-0000-4000-8000-000000000002', NULL, now() - interval '1 day')
ON CONFLICT (id) DO NOTHING;

-- 15. Thông báo trong ứng dụng (chưa đọc & đã đọc cho nhiều vai trò)
INSERT INTO notification (id, recipient_id, channel, event_key, alert_id, follow_up_event_id, appointment_id, status, attempts, sent_at, read_at, created_at)
VALUES
    ('9e000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000003', 'IN_APP', 'v6.alert.red.bn4', '9a000000-0000-4000-8000-000000000001', NULL, NULL, 'SENT', 1, now() - interval '20 minutes', NULL, now() - interval '20 minutes'),
    ('9e000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000003', 'IN_APP', 'v6.alert.red.bn5', '9a000000-0000-4000-8000-000000000002', NULL, NULL, 'SENT', 1, now() - interval '4 hours', NULL, now() - interval '4 hours'),
    ('9e000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000003', 'IN_APP', 'v6.alert.yellow.bn4', '9a000000-0000-4000-8000-000000000010', NULL, NULL, 'SENT', 1, now() - interval '2 days', now() - interval '1 day', now() - interval '2 days'),
    ('9e000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000002', 'IN_APP', 'v6.appt.req.bn8', NULL, NULL, '9b000000-0000-4000-8000-000000000004', 'SENT', 1, now() - interval '10 hours', NULL, now() - interval '10 hours'),
    ('9e000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000002', 'IN_APP', 'v6.appt.req.bn7', NULL, NULL, '9b000000-0000-4000-8000-000000000003', 'SENT', 1, now() - interval '6 hours', NULL, now() - interval '6 hours'),
    ('9e000000-0000-4000-8000-000000000006', '90000000-0000-4000-8000-000000000004', 'IN_APP', 'v6.appt.confirmed.bn4', NULL, NULL, '9b000000-0000-4000-8000-000000000001', 'SENT', 1, now() - interval '2 days', NULL, now() - interval '2 days'),
    ('9e000000-0000-4000-8000-000000000007', '90000000-0000-4000-8000-000000000011', 'IN_APP', 'v6.followup.autosuspend.bn11', NULL, '9c000000-0000-4000-8000-000000000002', NULL, 'SENT', 1, now() - interval '1 day', NULL, now() - interval '1 day'),
    ('9e000000-0000-4000-8000-000000000008', '10000000-0000-4000-8000-000000000004', 'IN_APP', 'v6.followup.prescdue.bn6', NULL, '9c000000-0000-4000-8000-000000000005', NULL, 'SENT', 1, now() - interval '3 hours', NULL, now() - interval '3 hours'),
    ('9e000000-0000-4000-8000-000000000009', '10000000-0000-4000-8000-000000000005', 'IN_APP', 'v6.patient.welcome.bn1', NULL, NULL, NULL, 'SENT', 1, now() - interval '3 days', now() - interval '2 days', now() - interval '3 days')
ON CONFLICT (recipient_id, channel, event_key) DO NOTHING;

-- 16. Lượt chạy tác vụ nền (operation_run) & Nhật ký kiểm toán (audit_event)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM operation_run WHERE metadata->>'seed_tag' = 'v6-op-1') THEN
        INSERT INTO operation_run (task_code, status, started_at, finished_at, metadata)
        VALUES
            ('BR06_COMPLIANCE_SWEEP', 'SUCCEEDED', now() - interval '1 day', now() - interval '1 day' + interval '4 seconds', '{"seed_tag":"v6-op-1","checkedPatients":6,"reminded":1,"autoSuspended":1}'::jsonb),
            ('BR07_PRESCRIPTION_DUE_SWEEP', 'SUCCEEDED', now() - interval '6 hours', now() - interval '6 hours' + interval '2 seconds', '{"seed_tag":"v6-op-2","duePrescriptions":1}'::jsonb),
            ('DB_BACKUP_CHECK', 'SUCCEEDED', now() - interval '3 hours', now() - interval '3 hours' + interval '6 seconds', '{"seed_tag":"v6-op-3","backupAgeMinutes":42}'::jsonb);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM audit_event WHERE metadata->>'seed_tag' = 'v6-audit-1') THEN
        INSERT INTO audit_event (actor_id, action, object_type, object_id, patient_id, reason, metadata, occurred_at)
        VALUES
            ('10000000-0000-4000-8000-000000000001', 'ADMIN_USER_CREATED', 'app_user', '90000000-0000-4000-8000-000000000002', NULL, 'Cấp tài khoản bác sĩ Dinh dưỡng Nhi & Thai kỳ', '{"seed_tag":"v6-audit-1"}'::jsonb, now() - interval '30 days'),
            ('10000000-0000-4000-8000-000000000001', 'ADMIN_USER_STATUS_CHANGED', 'app_user', '90000000-0000-4000-8000-000000000013', NULL, 'Khóa tạm thời do nhập sai mật khẩu 5 lần liên tiếp', '{"seed_tag":"v6-audit-2","status":"LOCKED"}'::jsonb, now() - interval '3 days'),
            ('10000000-0000-4000-8000-000000000002', 'INTAKE_VERIFIED', 'patient_intake', '92000000-0000-4000-8000-000000000008', '90000000-0000-4000-8000-000000000008', 'Đối chiếu mã lượt khám PK-2026-1190', '{"seed_tag":"v6-audit-3"}'::jsonb, now() - interval '1 day'),
            ('10000000-0000-4000-8000-000000000002', 'THRESHOLD_APPROVED', 'threshold_rule', '97000000-0000-4000-8000-000000000001', NULL, 'Áp dụng ngưỡng huyết áp riêng cho bệnh nhân tăng huyết áp', '{"seed_tag":"v6-audit-4"}'::jsonb, now() - interval '20 days'),
            ('10000000-0000-4000-8000-000000000004', 'PRESCRIPTION_VERSION_PUBLISHED', 'prescription_version', '98100000-0000-4000-8000-000000000016', '90000000-0000-4000-8000-000000000006', 'Điều chỉnh giảm 150 kcal giữa kỳ', '{"seed_tag":"v6-audit-5"}'::jsonb, now() - interval '1 day'),
            ('90000000-0000-4000-8000-000000000002', 'PRESCRIPTION_STOPPED_EARLY', 'prescription', '98000000-0000-4000-8000-000000000012', '90000000-0000-4000-8000-000000000012', 'Bệnh nhân nhập viện điều trị đợt Gout cấp', '{"seed_tag":"v6-audit-6"}'::jsonb, now() - interval '3 days');
    END IF;
END $$;
COMMIT;
