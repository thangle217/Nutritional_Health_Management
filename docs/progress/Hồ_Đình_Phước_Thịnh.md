# Nhật ký tiến độ — 24521679 – Hồ Đình Phước Thịnh

- **Mã nhánh:** `hdp-thinh` (ví dụ: `feat/hdp-thinh/intake-30slots`, `feat/hdp-thinh/pause-appointments`, `feat/hdp-thinh/chat-notifications`)
- **Phạm vi phụ trách (v1.1):** `UC-PROF-04`, `UC-PROF-02`, `UC-PROF-03`, `UC-APPT-01`, `UC-COMM-01`, Notification Outbox (BE + FE)
- **Package Backend:** `com.nhom12.nutrition.intake` (dùng `PatientIntake` trong `patient/`), `.doctor`, `.communication`
- **Thư mục Frontend:** `frontend/src/features/{intake,assignments,tracking-pauses,appointments,chat,notifications}`
- **Màn hình UI:** `SCR-PAT-07`, `SCR-PAT-07A`, `SCR-PAT-08`, `SCR-DOC-05` (tạm dừng), `SCR-DOC-07`, `SCR-HD-01`, `SCR-HD-01B`, `SCR-HD-02`, `SCR-HD-03`
- **Tài liệu chi tiết:** [Hồ_Đình_Phước_Thịnh_tasks.docx](../tasks/Hồ_Đình_Phước_Thịnh_tasks.docx) | [AI_TASKS_OVERVIEW.md](../tasks/AI_TASKS_OVERVIEW.md)

> **Lưu ý phân công v1.1:** Nhận thêm `UC-PROF-04` (nộp `patient_intake` + tệp đính kèm minh chứng + hàng đợi Trưởng khoa `SCR-HD-01B`) để khép kín quy trình Trưởng khoa (`Tiếp nhận -> Phân công 30 ca -> Lịch khám`) và dùng chung upload `attachment` với Chat. Trong tuần đầu chưa có `frontend/`, bạn code Backend Phase A dùng `@WithMockUser` bình thường, rồi pull `main` sau PR #1 của Đặng Trần Thiện.

## Checklist giai đoạn

### Phase A — Tiếp nhận (`UC-PROF-04`) & Phân công 30 ca (`BR-01`)
- [x] API + UI Bệnh nhân nộp `patient_intake` (tối đa 1 hồ sơ mở, bắt buộc đã xác minh SĐT), bổ sung/rút, upload/tải `attachment` kiểm tra quyền (`SCR-PAT-07A`) — **Đã hoàn tất BE + UI (`PatientIntakePage`, `AttachmentPreviewModal`, `PatientIntakeWidget`, `fileApi`, Vitest PASS)**
- [x] API + UI Hàng đợi Trưởng khoa duyệt `VERIFIED / NEEDS_INFORMATION / DECLINED` kèm `audit_event` (`SCR-HD-01B`) — **Đã hoàn tất BE + UI (`HeadDoctorIntakeQueuePage`, `PageResponse`, Vitest PASS)**
- [x] API xem tải `doctor_tracking_load` + phân công/điều chuyển khóa hàng `patient -> clinician` chống vượt 30 suất `TRACKING` (`SCR-HD-02`) — **Đã hoàn tất BE + UI (`HeadDoctorAssignmentsPage`, `DoctorLoadWidget`, `/assignment-candidates`, `/assignments`, Vitest PASS)**
- [x] Điều chuyển đóng ca cũ, tạo hội thoại mới và bàn giao các cảnh báo `OPEN`/`ACKNOWLEDGED` trong cùng giao dịch. Bác sĩ cũ mất quyền truy cập, bệnh nhân giữ lịch sử chỉ đọc.

#### Ghi chú Phase A & Việc cần phối hợp
- **Bàn giao cảnh báo.** `AlertHandoffService` ghi `alert_event.TRANSFERRED` và phát thông báo cho bác sĩ mới. Quyền xử lý theo phân công hiện hành, còn `alert.assignment_id` lưu bác sĩ tại thời điểm phát sinh cho báo cáo SLA.
- **Upload tệp đính kèm:** Giới hạn multipart tạm giữ `1 MB` (mặc định Spring Boot) và lưu tại `./data/uploads` (cấu hình qua `app.storage.root`). Cần Nhóm trưởng nâng giới hạn multipart trong `application.yml` và thêm `data/uploads/` vào `.gitignore`.
- **Phục hồi từ `PAUSED`/`AUTO_SUSPENDED` (và `WAITING_CAPACITY` khi đủ 30/30):** Đã triển khai ở Phase B (`AssignmentService.resumeAssignment`, `/api/v1/head-doctor/assignments/{id}/resume`, `/api/v1/doctors/me/assignments/{id}/resume` và UI phục hồi ca).
- **Auth & `CurrentUser`:** Đã đồng bộ `CurrentActorProvider` với `CurrentUser` (`JwtAuthenticationFilter`) sau khi merge PR #1 từ `origin/main`, vẫn giữ nhánh dự phòng `@WithMockUser` cho test controller.
- **Test đồng thời ca thứ 31:** `AssignmentConcurrencyIT` kiểm thử 2 thread tranh slot trên PostgreSQL thật khi có biến môi trường `NHOM12_IT_DB_URL` (CI và `mvn -B test` mặc định bỏ qua).

### Phase B — Tạm dừng theo dõi (`UC-PROF-03`) & Lịch khám (`UC-APPT-01`)
- [x] API + UI `tracking_pause` (nộp, rút `PENDING`, duyệt `APPROVED/REJECTED`, tạo khẩn cấp) + phục hồi về `TRACKING` hoặc `WAITING_CAPACITY` — **Đã hoàn tất BE + UI (`TrackingPauseService`, `TrackingPauseController`, `AssignmentService.resumeAssignment`, `PatientTrackingPauseSection`, `DoctorTrackingPausesPage`, nút phục hồi trên `SCR-HD-02`)**
- [x] API + UI Đặt lịch `UC-APPT-01` (`REQUESTED`, `CONFIRMED`, `NEEDS_INFORMATION`, `DECLINED`, `COMPLETED`) tại `SCR-PAT-07` & `SCR-HD-03` — **Đã hoàn tất BE + UI (`AppointmentService`, `AppointmentController`, `HeadDoctorAppointmentController`, `DoctorAppointmentController`, `PatientAppointmentsPage`, `HeadDoctorAppointmentsPage`, `DoctorAppointmentsPage`)**

### Phase C — Hội thoại tư vấn, Thông báo Outbox & Kiểm thử tích hợp
- [x] Hội thoại bệnh nhân và bác sĩ hỗ trợ văn bản, tệp, thẻ sự kiện và đề nghị tái khám. Nút gọi dùng `work_contact` hoặc số bệnh nhân đã xác minh.
- [x] Tin nhắn bệnh nhân ghi `CHAT_MESSAGE` cho BR-06. Outbox chống trùng theo `(recipient_id, channel, event_key)` cho `IN_APP`/`EMAIL`. Hộp thư cho phép đọc thông báo độc lập với việc tiếp nhận cảnh báo.
- [x] E2E-2 trên PostgreSQL 17 xác minh tranh suất thứ 30, quyền chat/tệp/hồ sơ sau điều chuyển, lịch sử chỉ đọc và bàn giao cảnh báo mở cho bác sĩ mới.

## Lịch sử Commit & Push

> Dùng `.\scripts\log-commit.ps1 -MemberFile "Hồ_Đình_Phước_Thịnh.md" -Tested "..."` sau mỗi lần commit để tự động thêm dòng mới vào bảng bên dưới.

| Ngày | Branch | Commit | Nội dung đã làm | Kết quả Test | Ghi chú |
| --- | --- | --- | --- | --- | --- |
| 2026-12-02 | `feat/hdp-thinh/intake-30slots` | `2e7bf3d` | feat(intake,doctor): implement patient intake review and 30-slot assignment lock | mvn -B test PASS (38/38) | Hoan tat BE Phase A UC-PROF-04 va BR-01 |
| 2026-12-02 | `feat/hdp-thinh/intake-30slots` | `d53daf9` | chore(doctor,intake): sync CurrentActorProvider with Sprint 0 CurrentUser and fix WebMvcTest mocks | mvn -B test PASS (39/39 active, 8 IT skipped) | Dong bo CurrentUser sau khi merge PR #1 |
| 2026-12-05 | `feat/hdp-thinh/intake-assignments-ui` | `8154e0f` | feat(intake,assignments): add Phase A React UI and supporting backend listing APIs | mvn -B test PASS (41/41 active); npm run lint/test/build PASS (16/16) | Hoan tat UI Phase A SCR-PAT-07A, SCR-HD-01B, SCR-HD-02 va widget dashboard |
| 2026-12-08 | `feat/hdp-thinh/pause-appointments` | `9d51b45` | feat(doctor,appointments): implement tracking pauses, resume WAITING_CAPACITY, and appointments | mvn -B test PASS (77/77 active); npm run lint/test/build PASS (30/30) | Hoan tat Phase B UC-PROF-03 va UC-APPT-01 |
| 2026-12-11 | `feat/hdp-thinh/chat-notifications` | `f1a1b67` | feat(communication): implement assignment chat, notification outbox and alert handoff | PostgreSQL 17, mvn -B test 109/109. Chạy riêng AssignmentConcurrencyIT và ChatTransferE2EIntegrationTest 3/3. Lint, Vitest 38/38 (--maxWorkers=2), build đạt. | E2E-2: hai request trả 201/409, tải 30/30. Bác sĩ cũ nhận 403, bệnh nhân đọc chat cũ, bác sĩ mới thấy và tiếp nhận cảnh báo OPEN. Vitest mặc định từng timeout ở onboarding sau 5 giây. |
| 2026-12-19 | `fix/hdp-thinh/appointments-tracking` | `47765c3` | Chặn trùng lịch theo bác sĩ và bệnh nhân, giờ quá khứ, chốt thiếu bác sĩ, ghi kết quả sớm và lộ số khi hủy. Khóa thao tác đồng thời, kiểm tra bác sĩ hoạt động, tạm dừng đúng ngày và đồng bộ quyền cổng khi tiếp nhận. | PostgreSQL 17, mvn -B test 119/119 gồm 9 ca hồi quy. Chạy riêng AssignmentConcurrencyIT và ChatTransferE2EIntegrationTest 3/3. Lint, Vitest 43/43 (--maxWorkers=2), build đạt. | Tranh giờ chỉ một lịch thành công. BR-01 giữ 30/30. E2E-2 bác sĩ cũ nhận 403, bệnh nhân đọc chat cũ, bác sĩ mới nhận cảnh báo OPEN. Dev cần APP_SCHEDULING_ENABLED=true để quét đơn nghỉ mỗi phút. Test gọi trực tiếp tác vụ. Trang tiếp nhận kiểm tra lại sau 15 giây khi chờ duyệt hoặc phân công. |
