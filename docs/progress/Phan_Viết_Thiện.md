# Nhật ký tiến độ — 24521666 – Phan Viết Thiện

- **Mã nhánh:** `pv-thien` (ví dụ: `feat/pv-thien/journal-yellow-alert`, `feat/pv-thien/metrics-alerts-jobs`, `feat/pv-thien/reports-admin-ops`)
- **Phạm vi phụ trách (v1.1):** `UC-JOUR-01..03`, `UC-METR-01`, `UC-ALRT-01..02`, `UC-REPO-01..02`, `UC-AUDT-01`, Job `BR-06` & `BR-07` (BE + FE)
- **Package Backend:** `com.nhom12.nutrition.journal`, `.healthmetric`, `.alert`, `.report`, `.audit`
- **Thư mục Frontend:** `frontend/src/features/{journals,metrics,alerts,reports,admin-ops}`
- **Màn hình UI:** `SCR-PAT-01` (widget theo dõi), `SCR-PAT-03`, `SCR-PAT-03B`, `SCR-PAT-04`, `SCR-PAT-05`, `SCR-DOC-01` (widget theo dõi/cảnh báo), `SCR-DOC-05` (hiệu chỉnh 48h), `SCR-DOC-06`, `SCR-DOC-08`, `SCR-HD-05`, `SCR-HD-06`, `SCR-ADM-03`, `SCR-ADM-04`
- **Tài liệu chi tiết:** [Phan_Viết_Thiện_tasks.docx](../tasks/Phan_Viết_Thiện_tasks.docx) | [AI_TASKS_OVERVIEW.md](../tasks/AI_TASKS_OVERVIEW.md)

> **Lưu ý phân công v1.1:** Khung layout tổng và `SCR-ADM-00` do Đặng Trần Thiện dựng sẵn ở Sprint 0; bạn tập trung các màn hình nghiệp vụ bên dưới và cắm widget KPI vào slot của `SCR-PAT-01`, `SCR-DOC-01`. Trong tuần đầu chưa có `frontend/`, bạn code Backend Phase A dùng `@WithMockUser` bình thường, rồi pull `main` sau PR #1.

## Checklist giai đoạn

### Phase A — Nhật ký 48h & Cảnh báo Vàng Calo (`BR-03`, `BR-04`, `UC-JOUR-03`)
- [x] Ghi 6 bữa (`AS_PLANNED/DIFFERENT/SKIPPED`) & `journal_water` + lưu snapshot dinh dưỡng lúc ghi
- [x] Nút `Gửi nhật ký ngày` (cảnh báo bữa thiếu, gửi 1 bản/ngày, tạo thẻ Chat & thông báo Bác sĩ)
- [x] Tự sửa trong 48h (`Asia/Ho_Chi_Minh`) ghi `journal_revision`; quá 48h tạo `journal_correction_request` cho bác sĩ duyệt (`SCR-DOC-05`)
- [x] Đánh giá Calo: đúng `15.0%` không báo, `> 15%` hai chiều tạo/cập nhật 1 Cảnh báo Vàng/ngày (`SCR-PAT-03`, `SCR-PAT-03B`)

### Phase B — Chỉ số, Ngưỡng Đỏ SLA & Job nền Idempotent (`BR-05`, `BR-06`, `BR-07`)
- [x] Nhập cân nặng/BMI, HA theo cặp (`Systolic >= Diastolic`), đường huyết kèm bối cảnh + `replaces_id` giữ nguồn cũ (`SCR-PAT-04`)
- [x] Cấu hình `threshold_rule` (`condition_priority` cá nhân -> bệnh lý -> chung) tại `SCR-HD-05` & `Alert RED` SLA `60p/2h` tại `SCR-DOC-06` (tách Đọc != Tiếp nhận != Giải quyết)
- [x] Spring Scheduler `BR-06` (ngày thứ 2 báo cáo, thứ 3 nhắc, thứ 6 tự tạm ngưng trừ ngày `PAUSED APPROVED`) & `BR-07` (nhắc trước `end_date` 3 ngày) dùng `dedupe_key`

### Phase C — 7 Nhóm Báo cáo CSV, Biểu đồ & Vận hành Admin
- [x] 4 nhóm biểu đồ tiến độ Recharts (`SCR-PAT-05`) & widget `SCR-PAT-01`, `SCR-DOC-01`
- [x] 6 báo cáo chuyên môn + xuất CSV giữ đúng bác sĩ tại thời điểm phát sinh (`SCR-DOC-08`, `SCR-HD-06`)
- [x] Quản lý `system_setting` (+ `system_setting_history` bắt buộc lý do), `operation_run`, Audit Log che lâm sàng mặc định & báo cáo thứ 7 (`SCR-ADM-03`, `SCR-ADM-04`)
- [x] Pass test `E2E-4`, `E2E-5`, `E2E-6`, `E2E-8` (`TrackingWorkflowE2EIntegrationTest` chạy trên PostgreSQL 17 CI qua `AUTH_TEST_DATABASE_URL`)

## Lịch sử Commit & Push

> Dùng `.\scripts\log-commit.ps1 -MemberFile "Phan_Viết_Thiện.md" -Tested "..."` sau mỗi lần commit để tự động thêm dòng mới vào bảng bên dưới.

| Ngày | Branch | Commit | Nội dung đã làm | Kết quả Test | Ghi chú |
| --- | --- | --- | --- | --- | --- |
| 2026-12-02 | `feat/pv-thien/tracking-alerts-reports` | `5b5b0c9` | feat(tracking): implement journals 48h, vitals, alerts SLA, BR-06/07 jobs, 7 reports CSV, and admin ops | mvn test PASS; FE lint/test/build PASS | Hoàn tất Phase A-C (UC-JOUR-01..03, UC-METR-01, UC-ALRT-01..02, UC-REPO-01..02, UC-AUDT-01, BR-06/07) |
| 2026-12-06 | `feat/pv-thien/tracking-alerts-reports` | `d1ae363` | fix(tracking-ui): sync NutriCare theme, real BMI sparklines, and BR-05 disclaimers | FE lint/test (12/12)/build PASS; Backend untouched (CI verified) | Đồng bộ origin/main (PR #2 & #5), bỏ hardcode bmi={22}, thêm sparkline & deltaKg thật, đồng bộ bg-cream/bg-paper và chú thích BR-05 |
| 2026-12-08 | `feat/pv-thien/e2e-integration-tests` | `10f4898` | test(tracking): add PostgreSQL E2E-4,5,6,8 integration tests and align SQL column names | mvn -B test PASS (76 tests); E2E-4/5/6/8 ready for Postgres CI | Sửa 4 tên cột SQL khớp schema V1 và thêm TrackingWorkflowE2EIntegrationTest cho E2E-4, 5, 6, 8 |
| 2026-12-10 | `feat/pv-thien/e2e-integration-tests` | `0917e4b` | Merge remote-tracking branch 'origin/main' into feat/pv-thien/e2e-integration-tests | mvn -B test -Dtest=TrackingWorkflowE2EIntegrationTest PASS (4/4 on PostgreSQL 17.12) | Sửa thứ tự seed DRAFT->PUBLISHED trong E2E-4 để qua trigger protect_published_prescription_content và đồng bộ origin/main |
| 2026-12-10 | `feat/pv-thien/e2e-integration-tests` | `b730bd7` | fix(test): isolate E2E-6 compliance sweep date and login IP from seeded CI tests | TrackingE2E (4/4) -> AuthIntegrationTest (11/11) PASS on Postgres 17 | Cô lập ngày chạy BR-06 về 2025-01-20 và IP login riêng để không ảnh hưởng benhnhan1 của AuthIntegrationTest trên Linux CI |
| 2026-12-16 | `fix/e2e-full-web-polish` | `d9d9092` | fix(web): resolve E2E functional, layout, and i18n issues across all roles | Backend CI Postgres 17 PASS; FE lint/test (39/39)/build PASS; Browser E2E 4 roles PASS | PR #15 (merged): Rà soát E2E toàn hệ thống; bổ sung detailSummary cảnh báo, patientName Audit Log, lọc HEAD_DOCTOR 0 ca ở Báo cáo 4, thêm biểu đồ nước & Việt hóa UI 4 vai trò |
| 2026-12-16 | `fix/demo-readiness` | `ace4edd` | fix(demo): fix prescription item JDBC insert, BR-06 clock skew, and demo UX polish | mvn -B test PASS (110/110 on Postgres 17); FE lint/test (39/39)/build PASS; Browser E2E 6/6 PASS | PR #16 (merged): Sửa JDBC insert món chỉ định & ràng buộc operation_run_check BR-06, ánh xạ lỗi stored function sang tiếng Việt, ẩn nút Cổng hạn chế ở PatientTodayWidget và tối ưu UX demo |
| 2026-12-17 | `fix/demo-readiness` | `84ebfd5` | fix(demo): disable dev cron auto-suspend, clarify empty patient dropdown, and harden UX | mvn -B test PASS (110/110 on Postgres 17); FE lint/test (20/20 files)/build PASS; Browser E2E 7/7 PASS | PR #17 (merged): Tắt cron BR-06 mặc định ở dev/test (giữ bật prod), chống mất nháp & tự lưu trước khi gửi nhật ký, làm tròn % lệch Calo và Việt hóa thẻ Chat BR-06/BR-07 |
| 2026-12-29 | `feat/pv-thien/update-progress-log` | `0f6e1bd` | docs(progress): log merged PR #15..#17 and verify pv-thien modules on latest main | mvn -B test PASS (124/124 on Postgres 17); FE lint 0 warnings / vitest 23 files (50/50) / build PASS | Đồng bộ main mới nhất (sau V4-V6 seed, PR #19, PR #20); rà soát toàn bộ phân hệ journals/metrics/alerts/reports/admin-ops đảm bảo không lỗi hồi quy, đúng A11y & chú thích BR-05 |
