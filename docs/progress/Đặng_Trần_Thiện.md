# Nhật ký tiến độ — 24521657 – Đặng Trần Thiện

- **Mã nhánh:** `dt-thien` (ví dụ: `feat/dt-thien/sprint0-fe-core-auth`, `feat/dt-thien/onboarding-profile`, `feat/dt-thien/admin-users`)
- **Phạm vi phụ trách (v1.1):** **Sprint 0 Khung React Frontend + CI Frontend** + `UC-AUTH-01..04`, `UC-USER-01`, `UC-PROF-01`
- **Package Backend:** `com.nhom12.nutrition.auth`, `.user`, `.patient` (hồ sơ cơ bản & onboarding; giữ nguyên `PatientIntake`)
- **Thư mục Frontend:** `frontend/src/{app,components,layouts,routes,services,types,utils}`, `.nvmrc`, `.github/workflows/frontend-ci.yml`, `frontend/src/features/{auth,onboarding,profile,admin-users}`
- **Màn hình UI:** 5 Layout dùng chung + `SCR-PUB-01..05, 05B`, `SCR-PAT-06` (hồ sơ cơ bản), `SCR-ADM-00` (khung dashboard), `SCR-ADM-01`
- **Tài liệu chi tiết:** [Đặng_Trần_Thiện_tasks.docx](../tasks/Đặng_Trần_Thiện_tasks.docx) | [AI_TASKS_OVERVIEW.md](../tasks/AI_TASKS_OVERVIEW.md)

> **Lưu ý phân công v1.1:** Bạn làm xong **Sprint 0 (Khung React Frontend + Auth/JWT + `CurrentUser`)** và mở **PR #1** merge sớm lên `main` để 3 bạn còn lại gắn màn hình vào. Để cân bằng tải, `UC-PROF-04` (Tiếp nhận) đã chuyển sang Hồ Đình Phước Thịnh và `UC-PROF-05` (Bệnh lý/Dị ứng) đã chuyển sang Phạm Đình Thịnh.

## Checklist giai đoạn

### Phase A — Sprint 0: Khung React Frontend + Xác thực JWT (**Ưu tiên PR #1**)
- [x] Khởi tạo `frontend/` (React + TypeScript + Vite + Tailwind CSS + shadcn/ui + React Router + TanStack Query + React Hook Form + Zod + Recharts + Vitest), `.nvmrc`, `package-lock.json` & `.github/workflows/frontend-ci.yml`
- [x] Dựng 5 layout vai trò (`Public`, `Patient` với banner Cổng hạn chế/Đầy đủ, `Doctor`, `HeadDoctor`, `Admin`), `RoleGuard`, 5 semantic status tokens, `apiClient` (`/api/v1`, JWT + refresh rotation, Vite proxy `:5173 -> :8080`) & slot widget dashboard (`SCR-PAT-01`, `SCR-DOC-01`, `SCR-ADM-00`)
- [x] Backend Auth: JWT Access/Refresh rotation (`auth_session`), BCrypt, đăng ký `PATIENT` (`patient_code`, `joined_on`), OTP Email (`UC-AUTH-04`), `CurrentUser` helper cho 3 bạn kia dùng chung
- [x] Rate-limit & khóa tạm đăng nhập sai (`UC-AUTH-01`), Đổi mật khẩu (`UC-AUTH-02`), Đăng xuất (`UC-AUTH-03`), giao diện `SCR-PUB-01..04`

### Phase B — Bảng hỏi Onboarding BMI & Xác minh SĐT
- [x] Backend + UI Bảng hỏi ban đầu (`Lưu nháp`, tự tính BMI, lựa chọn `Chưa rõ`) & Verify SĐT OTP (`SCR-PUB-05`, `SCR-PUB-05B`)
- [x] Màn hình Hồ sơ cá nhân cơ bản `SCR-PAT-06` (tab Thông tin cá nhân)

### Phase C — Quản trị tài khoản Admin & Kiểm thử tích hợp
- [x] API + UI `SCR-ADM-01` (`/admin/users`) tạo nhân sự (+ `clinician`), khóa/mở, đổi role cascade `DOCTOR <-> HEAD_DOCTOR` kèm lý do bắt buộc & ghi `audit_event`
- [x] Khung `SCR-ADM-00` kết nối số liệu/widget tổng quan + hoàn tất test IDOR & cổng hạn chế `E2E-1`

## Lịch sử Commit & Push

> Dùng `.\scripts\log-commit.ps1 -MemberFile "Đặng_Trần_Thiện.md" -Tested "..."` sau mỗi lần commit để tự động thêm dòng mới vào bảng bên dưới.

| Ngày | Branch | Commit | Nội dung đã làm | Kết quả Test | Ghi chú |
| --- | --- | --- | --- | --- | --- |
| 2026-12-02 | `feat/dt-thien/sprint0-fe-core-auth` | `4b4ffbe` | feat(auth): bootstrap NutriCare frontend and JWT authentication | mvn -B test 20/20; npm ci, npm run lint, npm test 9/9, npm run build PASS | Sprint 0. PostgreSQL 17. Browser login, refresh, logout PASS. OTP gateway mocked in tests. |
| 2026-12-04 | `feat/dt-thien/ui-design-system-refresh` | `3ba305f` | feat(ui): refresh design system, shared widgets, layouts and auth | npm run lint, npm test (9/9), npm run build PASS | Nâng cấp Design System Kem - Lục bảo, components/shared, layouts và auth |
| 2026-12-04 | `feat/dt-thien/ui-design-system-refresh` | `f6127c1` | fix(layouts): align route paths, limited portal links and mobile scroll | npm run lint, npm test, npm run build PASS | Đồng bộ route URL các layout và khóa link Cổng hạn chế theo review PR #5 |
| 2026-12-06 | `feat/dt-thien/onboarding-profile` | `2d7e3ea` | feat(onboarding,profile): implement onboarding BMI, phone OTP UI, and patient profile | mvn -B test 70/70; npm run lint, npm test 22/22, npm run build PASS | Hoàn tất Phase B: UC-PROF-01, SCR-PUB-05/05B (/onboarding, /verify-phone) và SCR-PAT-06 (/patient/profile) |
| 2026-12-08 | `feat/dt-thien/admin-users` | `9ed5839` | feat(admin-users): implement UC-USER-01 admin user management, SCR-ADM-00/01, and E2E-1 tests | mvn -B test 85/85 (75 local + 10 PG CI); npm run lint, npm test 29/29, npm run build PASS | Hoàn tất Phase C: UC-USER-01, SCR-ADM-01 (/admin/users), SCR-ADM-00 live KPI & widget, và test IDOR/E2E-1 |
| 2026-12-10 | `feat/dt-thien/staff-change-password-modal` | `ebc6452` | feat(auth,layouts): add staff ChangePasswordDialog and fix admin-users JSON payload | npm run lint, npm test 37/37, npm run build PASS | Bổ sung modal Đổi mật khẩu (UC-AUTH-02) cho Doctor/HeadDoctor/Admin và sửa JSON body trong admin-users/api.ts |
| 2026-12-19 | `codex/nutricare-ui-refresh` | `26023bf` | feat(ui): refresh the NutriCare landing and patient workspace | mvn test 110 PASS, frontend 40 PASS, lint/build PASS, Playwright smoke PASS | Landing, nhật ký, sinh hiệu, danh mục món ăn, lịch hẹn và điều hướng. Tích hợp trên main sau PR 15–17. |
| 2026-12-19 | `codex/nutricare-ui-refresh` | `dcf3303` | fix(ui): keep admin settings readable on narrow screens | Frontend lint/build PASS, 40 tests PASS, Chromium 120 views PASS | Sửa tràn ngang màn cấu hình và bổ sung nhãn ô lý do kiểm toán. |
| 2026-12-22 | `codex/nutricare-workspace-redesign` | `2bc87cd` | Redesign NutriCare care workflows | Frontend lint, 40 tests and build PASS / 110 backend tests PASS / Browser and dashboard comparison PASS | UI-only PR; local demo fixture stays in the worktree |
