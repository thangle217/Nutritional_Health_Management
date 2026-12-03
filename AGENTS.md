# AGENTS.md — Quy chuẩn bắt buộc cho AI Coding Agents (Nhóm 12 — NutriCare)

Tài liệu này là **luật chung** cho mọi AI agent (Antigravity, Claude Code, Cursor, GitHub Copilot, Codex, Windsurf) khi làm việc trong repository `Nutritional_Health_Management`.

---

## 1. Kiến trúc & Tech Stack đã khóa (KHÔNG tự ý đổi)

| Thành phần | Công nghệ & Quy ước |
| --- | --- |
| **Backend** | Java 17 LTS (tương thích JDK 21 LTS) + Spring Boot `3.5.16` + Spring Data JPA + Spring Security + Flyway + Spring Scheduler |
| **Database** | PostgreSQL 17 (`port 5432`), 1 schema duy nhất `nutrition` (`54` bảng + `3` view đã tạo sẵn trong `V1..V3`) |
| **Frontend** | **React + TypeScript + Vite** đặt tại `frontend/` (cùng monorepo), Node.js LTS (`.nvmrc`, commit `package-lock.json`) |
| **UI Library & Visuals** | Sử dụng **Tailwind CSS + shadcn/ui + `lucide-react`** (KHÔNG cài thêm MUI, Ant Design, Chakra, Bootstrap). **Cho phép và khuyến khích** viết **Custom SVG Components** và **CSS Keyframe Animations** cho các thành phần trực quan đặc thù (ly nước tương tác, 4 thẻ sinh hiệu, minh họa Auth bình minh/ban đêm, micro-interactions), bắt buộc hỗ trợ `@media (prefers-reduced-motion: reduce)`. |
| **FE State & Form** | **React Router** + **TanStack Query** + **React Hook Form + Zod** + **Vitest / React Testing Library** |
| **Charts** | Dùng **Recharts** cho biểu đồ phân tích/báo cáo nhiều chuỗi dữ liệu (`SCR-PAT-05`, `SCR-DOC-08`, `SCR-HD-06`, `SCR-ADM-*`). **Cho phép Custom SVG nhẹ** cho sparkline xu hướng trong modal sinh hiệu, vạch chia công suất và đồ họa thiết bị y tế. |
| **API & CORS** | Base path `/api/v1`; dev backend `:8080`, Vite dev `:5173` (CORS đã mở `http://localhost:5173`) |

> Chi tiết nghiệp vụ & quy ước sâu đọc thêm tại `docs/specs/PROJECT_TECH_STACK_AND_CONVENTIONS.docx`, `docs/specs/Nhom12_Dac_Ta_UI_va_Luong_Man_Hinh.docx`, và `docs/database/README.md`.

### 1.1. Design System & UI Reference đã khóa (NutriCare)

- **Nguồn tham chiếu UI chuẩn (Source of Truth):** `docs/design/nutricare-reference.jsx` *(bắt buộc mọi AI đọc khi file này được thêm trong PR `feat/dt-thien/ui-design-system-refresh`; ngay trong PR đó, xóa chú thích này để khóa bắt buộc 100%)* — mọi màn hình `SCR-*` và component mới phải bám sát thẩm mỹ, tỷ lệ và bảng màu này, không tự quay về giao diện nền trắng/viền xám mặc định của `shadcn/ui`.
- **Bảng màu & CSS Variables cố định (đồng bộ trong `frontend/src/index.css`):**
  - Nền trang (`--background`): Kem dịu `#F3EDE0` (`#EAE2D0` cho khung ngoài Bác sĩ).
  - Bề mặt thẻ (`--card`, `--popover`): Kem sáng `#FAF6EE`; viền (`--border` / `--input`): `#E2DAC7` / `#DDD3BD`.
  - Màu chủ đạo (`--primary`): Xanh lục bảo trầm `#1E5F54` và nhấn đậm `#123832`.
  - Thẻ sinh hiệu cao cấp (Dark Vital Cards): Nền `#0F2420`, viền `#244A42`, thẻ số nổi `#FAF6EE`.
  - Chữ chính (`--foreground`): `#123832`; chữ phụ (`--muted-foreground`): `#4A5D58` (đảm bảo độ tương phản `>= 4.5:1`).
- **Typography:** Font **`Be Vietnam Pro`** (Google Fonts / `@fontsource/be-vietnam-pro`), cỡ chữ nội dung chính tối thiểu `14px` (`text-sm`), `12px` (`text-xs`) chỉ dùng cho chú thích phụ (thân thiện cả với người lớn tuổi).
- **Đặc trưng bố cục từng vai trò (không tự ý đổi thành sidebar nhàm chán):**
  - **Trang chủ (Public):** Hero toàn màn hình có lớp phủ gradient tối mỏng (scrim) đảm bảo độ tương phản chữ + nút CTA chính nổi bật; giữ bố cục thoáng màu kem `#FAF6EE` / `#EFE8D8`.
  - **Auth (Đăng nhập / Quên mật khẩu):** Chia đôi bằng đường cắt cong S-curve; tranh minh họa bên phải hiển thị **cửa đóng kín ban đêm** khi ẩn mật khẩu và **cửa mở + cảnh bình minh** khi bật icon con mắt.
  - **Bệnh nhân:** Thanh **Floating Icon Dock tròn đặt chính giữa** trên desktop + **Bottom Tab Bar** trên mobile, **vẫn giữ nguyên banner & phân quyền `Cổng hạn chế` vs `Cổng đầy đủ`** (`PatientLayout`); 4 ô sinh hiệu dùng Dark Vital Cards kèm đồ họa thiết bị SVG riêng biệt; tab **Lịch hẹn** theo luồng *Khám phá chuyên gia & lọc chuyên khoa → Chi tiết bác sĩ & chọn khung giờ trống → Xác nhận đặt lịch → Danh sách lịch hẹn có nút gọi* (không thêm luồng thanh toán/mua gói).
  - **Bác sĩ:** Sidebar 2 tông màu (`#1E5F54` phía trên để chọn bệnh nhân, `#123832` phía dưới hiển thị sinh hiệu của bệnh nhân đang chọn; tải tối đa vẫn là **`30` ca `TRACKING` theo `BR-01`**).
  - **Trưởng khoa:** Header + 4 thẻ KPI đặt trên nền xanh đậm `#123832` / `#1B4D45` độ tương phản cao.
  - **Admin:** Đồng bộ nền kem `#F3EDE0`, thẻ `#FAF6EE`, dùng `ConfirmDialog` cho mọi thao tác khóa/mở khóa hoặc đổi vai trò và chặn Admin tự khóa/tự đổi quyền chính mình.
- **Hợp đồng Export dùng chung (Chống gãy import giữa 4 nhánh):** Khi nâng cấp UI/Theme hoặc tách component sang `frontend/src/components/shared/`, **BẮT BUỘC giữ nguyên** các đường dẫn và tên export hiện có mà các thành viên đang import (hoặc giữ file re-export tương thích tại đường dẫn cũ):
  - `@/services/apiClient` (`apiClient`, `ApiError`, `authSession`, `login`)
  - `@/app/authContext` (`useAuth`)
  - `@/routes/featureRoutes` (`type FeatureRoutes`), `@/routes/rolePaths` (`roleHome`)
  - `@/components/dashboardSlots` (`type DashboardWidget`)
  - `@/components/ui/button` (`Button`)
  - `@/components/StatusBadge` (`StatusBadge`)
  - `@/components/ConfirmDialog` (`ConfirmDialog`)
  - `@/components/ViewState` (`LoadingState`, `EmptyState`, `ErrorState`, `ForbiddenState`)
  - `@/components/VitalWidgets` (`InteractiveWaterGlass`, `BathroomScaleSVG`, `BloodPressureMonitorSVG`, `GlucometerSVG`, `HeartRateCard`) — *giữ nguyên tên export để không gãy import, nhưng UI bên trong cả 4 chỉ số sinh hiệu bắt buộc hiển thị theo phong cách **Dark Vital Cards (`#0F2420`)** có đồ họa SVG bên trái + thẻ kem nổi `#FAF6EE` bên phải + 2 ô chỉ số phụ phía dưới.*
  - `@/components/ToastProvider` (`ToastProvider`), `@/components/toastContext` (`useToast`)

---

## 2. Quy trình Pre-Flight TRƯỚC khi sửa code

- **Task tính năng / Backend / Database** chạy đủ 4 bước sau:
  1. Đọc theo thứ tự: `AGENTS.md` -> `CONTRIBUTING.md` -> `docs/tasks/AI_TASKS_OVERVIEW.md` -> file `docs/progress/<Họ_Tên>.md` của thành viên đang giao việc -> `docs/database/README.md`.
  2. Kiểm tra nhánh Git hiện tại bằng `git branch --show-current`: **KHÔNG bao giờ sửa/commit trực tiếp trên `main`**. Nếu đang ở `main`, tạo hoặc chuyển sang nhánh `feat/<mã-tên>/<phạm-vi>` (xem `CONTRIBUTING.md`).
  3. Đối chiếu đúng phạm vi bảng DB, endpoint `/api/v1/...`, màn hình `SCR-*` và **thư mục được phép sửa** ở Mục 3 bên dưới.
  4. Trình bày ngắn gọn kế hoạch thay đổi (file sẽ sửa/tạo, test sẽ chạy) cho thành viên xác nhận rồi mới chỉnh sửa.
- **Task tinh chỉnh UI/CSS đơn lẻ** (chỉ chỉnh giao diện trong thư mục sở hữu hoặc `components/shared/`): chỉ cần đối chiếu `AGENTS.md` (Mục 1.1, 3, 5) + `docs/design/nutricare-reference.jsx` (nếu có) và đúng phạm vi thư mục được giao.
- **Nguyên tắc linh hoạt:** Đọc các file hiện có trong danh sách; nếu file nào chưa tồn tại trên nhánh hiện tại thì ghi chú ngắn và tiếp tục triển khai (không dừng kẹt quy trình).

---

## 3. Ma trận sở hữu thư mục & Quy tắc chống Merge Conflict (v1.1)

| Thành viên (Mã nhánh) | Backend Packages sở hữu (`backend/src/main/java/com/nhom12/nutrition/`) | Frontend Folders sở hữu (`frontend/src/`) | Nhật ký tiến độ |
| --- | --- | --- | --- |
| **Đặng Trần Thiện** (`dt-thien`) | `auth/`, `user/`, `patient/` (hồ sơ cơ bản & onboarding) | **Sprint 0 & UI Theme Core:** `app/`, `components/ui/`, `components/shared/`, `layouts/`, `routes/`, `services/`, `types/`, `utils/`, `index.css`, `.nvmrc` <br>+ `features/auth/`, `features/onboarding/`, `features/profile/`, `features/admin-users/` | `docs/progress/Đặng_Trần_Thiện.md` |
| **Hồ Đình Phước Thịnh** (`hdp-thinh`) | `intake/` (dùng `PatientIntake` trong `patient/`), `doctor/`, `communication/` | `features/intake/`, `features/assignments/`, `features/tracking-pauses/`, `features/appointments/`, `features/chat/`, `features/notifications/` | `docs/progress/Hồ_Đình_Phước_Thịnh.md` |
| **Phạm Đình Thịnh** (`pd-thinh`) | `clinical/`, `food/`, `mealplan/` | `features/declarations/`, `features/foods/`, `features/templates/`, `features/prescriptions/` | `docs/progress/Phạm_Đình_Thịnh.md` |
| **Phan Viết Thiện** (`pv-thien`) | `journal/`, `healthmetric/`, `alert/`, `report/`, `audit/` | `features/journals/`, `features/metrics/`, `features/alerts/`, `features/reports/`, `features/admin-ops/` | `docs/progress/Phan_Viết_Thiện.md` |

### Các file BẢO VỆ & Thư mục mở rộng dùng chung
- **Tuyệt đối không tự ý sửa:** `backend/pom.xml`, `backend/src/main/resources/application*.yml`, `GlobalExceptionHandler.java`, `OpenApiConfig.java`, `SecurityConfig.java` (trừ PR Auth/Security đã thống nhất), `V1__init_schema.sql`, `V2__publish_prescription_and_views.sql`, `V3__dev_seed.sql`, `docs/database/*`, file `docs/progress/<Tên_bạn_khác>.md`, package Backend hoặc `frontend/src/features/*` của thành viên khác, và giữ nguyên `PatientIntake.java` / `IntakeStatus.java` tại `patient/`.
- **Khóa primitive shadcn/ui:** `frontend/src/components/ui/*` chỉ chứa primitive gốc của `shadcn/ui` (tự kế thừa theme Kem – Lục bảo từ `frontend/src/index.css`); không tự ý cài thêm dependency ngoài vào `frontend/package.json` / `package-lock.json` nếu chưa thống nhất nhóm.
- **Mở thư mục dùng chung `frontend/src/components/shared/`:** Chứa các component đặc trưng tái sử dụng cho NutriCare (`StatusBadge.tsx`, `SmartImage.tsx`, `VitalCards/*`, `WaterGlass.tsx`, `ConfirmDialog.tsx`...). Thành viên được phép **thêm file component mới** vào đây trong PR mà không sửa đè file của thành viên khác hay làm vỡ các import path đang chạy.

---

## 4. Thứ tự phối hợp Sprint 0 & Nâng cấp Theme (không chặn nhau)

1. **Khung nền & Auth (`PR #1` đã merge vào `main`):** `frontend/` (Vite + React + TS + Tailwind + shadcn/ui + React Router + TanStack Query + RHF + Zod + Recharts + Vitest), CI `.github/workflows/frontend-ci.yml`, `/api/v1/auth/**` + `CurrentUser`.
2. **PR làm mới Design System UI (`feat/dt-thien/ui-design-system-refresh`):** Đặng Trần Thiện bổ sung `docs/design/nutricare-reference.jsx`, cập nhật CSS Variables trong `frontend/src/index.css`, nâng cấp `layouts/`, `components/shared/` và `features/auth/` theo Mục 1.1 mà **vẫn giữ 100% Hợp đồng Export** cho 3 bạn còn lại -> merge vào `main`, các bạn chỉ cần `git pull origin main` về nhánh mình để hưởng theme mới không conflict.

---

## 5. Luật kỹ thuật cứng (Hard Guardrails)

### Backend & Database
1. **Bảo mật & Chống IDOR:** 100% kiểm tra Role và Ownership thực hiện tại Backend (ẩn nút ở React KHÔNG phải bảo mật). Bệnh nhân chỉ xem/sửa ca của mình; Bác sĩ chỉ xem/sửa bệnh nhân có `assignment` đang hiệu lực do mình phụ trách; Admin xem hỗ trợ nhưng KHÔNG được sửa chỉ định y khoa.
2. **DTO & Hợp đồng API:** URL dạng `/api/v1/<danh-tu-so-nhieu>`, JSON `camelCase`, phân trang `page`/`size` (`<= 100`)/`sort`. **Không trả trực tiếp Entity JPA** ra Controller. Mọi lỗi nghiệp vụ ném `BusinessException` theo format `ApiErrorResponse` (không lộ SQL/stacktrace).
3. **Stored Functions:** Ban hành và đóng/dừng sớm phiếu chỉ định **bắt buộc** gọi qua `PrescriptionProcedureService` (`publish_prescription`, `close_or_stop_prescription`), không tự viết lại transaction lẻ làm lệch snapshot `applied_prescription_day`.
4. **Múi giờ & Đơn vị:** DB lưu `timestamptz` (UTC), mọi ranh giới "ngày" (`48h` sửa nhật ký, `BR-02` 7–30 ngày, `BR-06` 2/3/6 ngày, `BR-07` trước `end_date` 3 ngày) tính theo `Asia/Ho_Chi_Minh`. Giữ chính xác đơn vị: chiều cao `cm`, cân nặng `kg`, năng lượng `kcal`, macro `g`, sodium/cholesterol `mg` (`sodium_mg` — không quy thành "muối"), nước `ml`, huyết áp `mmHg` (cặp `systolic >= diastolic`), đường huyết `mmol/L`.
5. **Bất biến lịch sử & Idempotency:** Không xóa cứng hồ sơ lâm sàng; sửa món ăn không làm đổi `kcal` nhật ký đã ghi; Job nền `BR-06`/`BR-07` và Alert Đỏ phải chống trùng bằng `dedupe_key`.

### Frontend (React)
1. **Nhãn y khoa & Ngữ cảnh cảnh báo:** Giao diện tiếng Việt có dấu; nhãn chế độ ăn giảm natri ghi **`Ít natri`** (kèm đơn vị `mg` khi nối API, không ghi `"Ít muối"`). Không cần gắn banner disclaimer cồng kềnh trên mọi trang, nhưng ngay dưới thẻ hoặc modal **Cảnh báo chỉ số Đỏ/Vàng (`BR-05`)** cần có 1 dòng chú thích nhỏ gọn (`text-xs text-muted-foreground`): *"Cảnh báo theo ngưỡng cấu hình, không phải chẩn đoán y khoa"*. Dùng 5 semantic token (`success`, `warning`, `danger`, `info`, `muted`) kèm **icon + nhãn chữ**, không chỉ dùng màu sắc.
2. **Accessibility (A11y) bắt buộc:**
   - Không dùng `<div onClick>` — mọi phần tử bấm được phải là `<button type="button">` hoặc thẻ `<a href>` / `<Link>`.
   - Mọi Modal phải có `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, đóng được bằng phím `Escape`.
   - Toast thông báo dùng `role="status"` và `aria-live="polite"`.
   - Tuyệt đối không dùng `window.alert()` / `window.confirm()`, luôn dùng `ConfirmDialog` chuẩn của hệ thống.
3. **Đủ trạng thái UX & Kiểm soát kiểu dữ liệu:** Trang gọi API phải xử lý `loading`, `empty`, `error` (giữ nguyên dữ liệu đang nhập khi lỗi submit), và `403 permission denied`. TypeScript strict khớp OpenAPI (`/v3/api-docs`), form dùng Zod.
4. **Phòng gọi Video tư vấn (Tab Lịch hẹn — Tùy chọn UX):** Nếu hiển thị phòng gọi mô phỏng trong tab Lịch hẹn, **chỉ dùng UI Interactive Mock hoặc WebRTC cục bộ** (KHÔNG cài thêm SDK bên thứ 3 vào `package.json`, KHÔNG thêm luồng "mua gói/thanh toán", và **giữ nguyên nút gọi điện `tel:`** tuân thủ quy tắc ẩn/hiện SĐT `UC-COMM-01`).

### Git & Kiểm thử trước Commit
- Không bao giờ stage `.env`, `.env.*`, `backend/target/`, `frontend/node_modules/`, `frontend/dist/`, hay file lock `~$*`.
- Chạy `mvn -B test` trong `backend/` và `npm run lint && npm test && npm run build` trong `frontend/` chắc chắn PASS 100% trước khi commit/mở PR.
- Sau khi commit code, chạy `.\scripts\log-commit.ps1 -MemberFile "<Họ_Tên>.md" -Tested "..." -Notes "..."` và amend/commit bổ sung **duy nhất file `.md` mang tên mình** trong `docs/progress/`.
