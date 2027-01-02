# Kiến trúc tổng thể NutriCare

> Tài liệu này mô tả kiến trúc đang có trong repository sau merge `d616b19` trên `main`.
> Backend được tổ chức theo **modular monolith**: các module nghiệp vụ nằm trong cùng một Spring Boot process, dùng chung một schema PostgreSQL nhưng giữ ranh giới package, API và ownership rõ ràng.

## 1. Nguyên tắc kiến trúc

- Frontend React + TypeScript + Vite gọi backend qua `/api/v1`.
- Backend Spring Boot 3.5.x chạy Java 17, xác thực JWT/session và kiểm tra Role + Ownership ở server.
- PostgreSQL 17 là nguồn dữ liệu nghiệp vụ duy nhất trong schema `nutrition`.
- Những chuyển trạng thái quan trọng của phiếu (`publish_prescription`, `close_or_stop_prescription`) chạy qua stored function và `PrescriptionProcedureService`.
- Controller trả DTO `camelCase`, không trả trực tiếp Entity hoặc `SELECT *` ra API.
- Flyway quản lý migration; scheduler xử lý các job theo dõi/cảnh báo định kỳ.
- Frontend dùng React Router, TanStack Query, Tailwind/shadcn primitives và shared NutriCare design system.

## 2. Sơ đồ kiến trúc tổng thể

```mermaid
flowchart LR
    subgraph Client[Client layer]
        Browser[Web Browser]
        FE[React + TypeScript + Vite\nReact Router + TanStack Query]
        DS[Shared Design System\nTailwind + shadcn/ui + lucide-react]
        Browser --> FE
        FE --> DS
    end

    subgraph API[Application layer - Spring Boot modular monolith]
        Security[SecurityConfig\nJWT/session + CurrentUser]
        Web[REST Controllers\n/api/v1/**]
        Clinical[Clinical module\nDeclarations + medications]
        Catalog[Food module\nfoods + food groups]
        Mealplan[Mealplan module\ntemplates + prescriptions]
        Care[Care modules\npatient + intake + doctor + communication]
        Health[Journal + HealthMetric + Alert]
        Ops[Report + Audit + Admin Ops]
        Shared[Shared infrastructure\nDTO rules + errors + time + notifications]
        Scheduler[Scheduled jobs\nBR-06 / BR-07 / lifecycle]

        Security --> Web
        Web --> Clinical
        Web --> Catalog
        Web --> Mealplan
        Web --> Care
        Web --> Health
        Web --> Ops
        Clinical --> Shared
        Catalog --> Shared
        Mealplan --> Shared
        Care --> Shared
        Health --> Shared
        Ops --> Shared
        Scheduler --> Health
        Scheduler --> Care
    end

    subgraph Data[Data layer]
        Flyway[Flyway V1..V9]
        DB[(PostgreSQL 17\nschema nutrition)]
        Functions[Stored functions + triggers\npublish / close-or-stop / snapshots]
        Views[Read views\npatient_prescription_calendar + summaries]
        Flyway --> DB
        DB --- Functions
        DB --- Views
    end

    FE -->|JSON/HTTPS| Security
    Web --> DB
    Clinical --> DB
    Catalog --> DB
    Mealplan --> DB
    Care --> DB
    Health --> DB
    Ops --> DB
    Mealplan -->|critical transitions| Functions
    Health --> Views
```

## 3. Phân rã frontend

```mermaid
flowchart TB
    App[App.tsx\nQueryClientProvider + AuthProvider + RouterProvider]
    Router[Router / role paths]
    Layouts[Role layouts\nPublic / Patient / Doctor / HeadDoctor / Admin]
    Shared[Shared components\nStatusBadge, ViewState, ConfirmDialog, Toast, illustrations]
    Services[services/apiClient\nAuth session, refresh lock, ApiError]

    subgraph Features[Feature modules]
        Auth[auth / onboarding / profile]
        Patient[patients / declarations / prescriptions / foods]
        Doctor[assignments / tracking-pauses / appointments / chat]
        Clinical[foods / templates / declarations / prescriptions]
        Monitoring[journals / metrics / alerts / reports]
        Admin[admin-users / admin-ops]
    end

    App --> Router --> Layouts
    Layouts --> Features
    Features --> Shared
    Features --> Services
    Services --> API[REST /api/v1]

    Patient --> P1[Patient portal\nrestricted vs full access]
    Doctor --> D1[Doctor workspace\nselected patient + assignment scope]
    Clinical --> C1[Catalog and meal-plan workflows\nfood safety + prescription lifecycle]
    Monitoring --> M1[Journal, metric, alert and report views]
    Admin --> A1[User, settings, audit and operations]
```

### Frontend responsibilities

| Layer | Responsibility | Examples |
| --- | --- | --- |
| `app/` + `routes/` | Bootstrap, auth context and role-aware navigation | `App.tsx`, `router.tsx`, `rolePaths.ts` |
| `layouts/` | Role shell, navigation, portal boundaries and responsive layout | `PatientLayout`, `DoctorLayout`, `HeadDoctorLayout` |
| `features/*` | Screen-specific queries, forms, mutations and flow state | `DeclarationsPage`, `FoodsPage`, `TemplatesPage`, `PrescriptionsPage` |
| `components/shared/` | NutriCare-specific reusable visuals and interaction patterns | `StatusBadge`, `ConfirmDialog`, `ViewState`, `HealthIllustration` |
| `services/` | HTTP contract, token refresh, API error normalization | `apiClient.ts` |

## 4. Phân rã backend theo package và lớp

```mermaid
flowchart TB
    subgraph Module[Business modules]
        Auth[auth + user + patient]
        Intake[intake]
        Doctor[doctor]
        Clinical[clinical]
        Food[food]
        Mealplan[mealplan]
        Communication[communication]
        Journal[journal]
        Metric[healthmetric]
        Alert[alert]
        Report[report]
        Audit[audit]
    end

    Controller[Controller / REST DTO] --> Service[Service / Store / Repository]
    Service --> Rule[Business rules + ownership guards]
    Rule --> Jdbc[JDBC / JPA access]
    Jdbc --> DB[(PostgreSQL nutrition)]

    Auth --> Controller
    Intake --> Controller
    Doctor --> Controller
    Clinical --> Controller
    Food --> Controller
    Mealplan --> Controller
    Communication --> Controller
    Journal --> Controller
    Metric --> Controller
    Alert --> Controller
    Report --> Controller
    Audit --> Controller

    Mealplan --> Procedure[PrescriptionProcedureService]
    Procedure --> Functions[publish_prescription\nclose_or_stop_prescription]
    Functions --> DB

    Cross[shared/config + shared/error + shared/web] --> Controller
    Cross --> Service
```

### Class/layer decomposition

#### Web/API layer

- `AuthController`, `PatientProfileController`: đăng nhập, refresh, hồ sơ và onboarding.
- `ClinicalModuleController`, `MedicationController`: khai báo bệnh lý/dị ứng, review và `FoodSafetyReview`.
- `FoodModuleController`: food group, food version, review và trạng thái `AVAILABLE/RESTRICTED/SUSPENDED`.
- `MealplanModuleController`: template, prescription, day/item authoring, publish và stop sớm.
- `JournalController`, `HealthMetricController`, `AlertController`: nhật ký, sinh hiệu, assessment và alert SLA.
- `ReportController`, `AdminOpsController`: báo cáo CSV, settings, operations và audit.

#### Application/business layer

- `PrescriptionProcedureService`: cổng duy nhất để gọi stored function cho ban hành/đóng phiếu.
- `AssignmentService`, `TrackingPauseService`, `TrackingPauseLifecycleJob`: ownership ca, trạng thái theo dõi và lifecycle pause.
- `JournalService`, `HealthMetricService`, `AlertService`: snapshot dinh dưỡng, ngưỡng y khoa, dedupe và SLA.
- `NotificationOutboxService`: ghi outbox/in-app notification sau các thay đổi nghiệp vụ.
- Các `*Store`/`*Repository`: truy vấn chuyên biệt theo module, không để controller tự điều phối transaction dài.

#### Cross-cutting layer

- `SecurityConfig` + `SecurityContextHelper`: xác thực, lấy `CurrentUser` và role.
- `GlobalExceptionHandler`: chuẩn hóa `BusinessException`, validation và lỗi PostgreSQL thành `ApiErrorResponse` tiếng Việt.
- `OpenApiConfig`: mô tả hợp đồng REST.
- `SchedulerConfig`: bật scheduled jobs.
- `VietnameseSearchUtil`: tìm kiếm tên món/danh mục không phân biệt dấu.

## 5. Luồng nghiệp vụ tiêu biểu

### 5.1. Ban hành phiếu và an toàn dị ứng

```mermaid
sequenceDiagram
    actor Doctor as Bác sĩ
    participant UI as PrescriptionsPage
    participant API as MealplanModuleController
    participant Proc as PrescriptionProcedureService
    participant DB as PostgreSQL
    participant Review as ClinicalModuleController

    Doctor->>UI: Chọn bệnh nhân, ngày, món và cảnh báo
    UI->>API: POST /prescriptions + POST days/items
    API->>DB: kiểm tra assignment TRACKING + validation
    Doctor->>UI: Xác nhận Ban hành
    UI->>API: POST /prescriptions/versions/{id}/publish
    API->>Proc: publishPrescription(versionId, actorId)
    Proc->>DB: publish_prescription(...)
    DB-->>Proc: snapshot applied_prescription_day
    Proc-->>API: transaction success / business error
    API-->>UI: DTO camelCase + toast/error state
    Doctor->>Review: Xác nhận khai báo dị ứng
    Review->>DB: tạo food_safety_review cho ngày/món trùng
```

### 5.2. Dừng sớm và giải phóng ngày

```mermaid
sequenceDiagram
    actor Doctor as Bác sĩ
    participant UI as PrescriptionsPage
    participant API as MealplanModuleController
    participant Proc as PrescriptionProcedureService
    participant DB as PostgreSQL

    Doctor->>UI: Nhập lý do và chọn Dừng sớm
    UI->>API: POST /prescriptions/{id}/close
    API->>Proc: closeOrStopPrescription(..., STOPPED_EARLY, reason)
    Proc->>DB: close_or_stop_prescription(...)
    DB->>DB: giữ ngày đã diễn ra\nxoá applied days tương lai\nghi audit_event
    DB-->>API: status STOPPED_EARLY
    API-->>UI: invalidate prescriptions + hiển thị toast
```

## 6. Ranh giới dữ liệu và bất biến

| Ranh giới | Quy tắc |
| --- | --- |
| API ↔ frontend | JSON `camelCase`, lỗi `ApiErrorResponse`, ngày dùng ISO `YYYY-MM-DD`; frontend không suy đoán quyền từ việc ẩn nút. |
| Controller ↔ nghiệp vụ | Controller lấy `CurrentUser`, kiểm tra role/ownership; nghiệp vụ ném `BusinessException` cho lỗi dự kiến. |
| Nghiệp vụ ↔ DB | Dùng transaction ở service/controller phù hợp; stored function giữ tính nguyên tử cho publish/close. |
| Phiếu ↔ nhật ký | `food_version` được snapshot khi ghi nhật ký; sửa catalog không làm đổi lịch sử dinh dưỡng. |
| Thời gian | Ranh giới ngày nghiệp vụ tính theo `Asia/Ho_Chi_Minh`; timestamp DB lưu `timestamptz`/UTC. |
| UI state | Mọi query có `loading/empty/error/403`; mutation giữ input, hiển thị lỗi và trạng thái pending. |

## 7. Triển khai và kiểm thử

```mermaid
flowchart LR
    Dev[Developer workstation\nNode LTS + Maven + PostgreSQL]
    CI[GitHub Actions\nBackend CI + Frontend CI]
    FEBuild[npm lint / test / build]
    BEBuild[mvn -B test]
    App[Spring Boot application :8080]
    Vite[Vite dev server :5173]
    PG[(PostgreSQL 17 :5432)]

    Dev --> Vite
    Dev --> App
    App --> PG
    CI --> FEBuild
    CI --> BEBuild
    BEBuild --> PG
    Vite -->|proxy /api| App
```

## 8. Hướng mở rộng được khuyến nghị

1. Giữ modular monolith cho đến khi có nhu cầu scale độc lập; không tách microservice chỉ vì số lượng package tăng.
2. Khi API ổn định, sinh OpenAPI client type cho frontend để giảm `Record<string, unknown>` ở các màn hình cũ.
3. Bổ sung contract test cho các luồng có stored function: publish, stop early, allergy review và snapshot journal.
4. Đưa query/read model nặng của report/calendar vào read service riêng nếu PostgreSQL trở thành nút cổ chai.
5. Tách `NotificationOutboxService` thành worker riêng chỉ khi cần retry/delivery scale cao; hiện tại cùng transaction boundary là phù hợp.
