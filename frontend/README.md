# NutriCare Sprint 0

Chạy backend từ thư mục `backend/` với `mvn spring-boot:run` và PostgreSQL 17 theo README ở gốc repo. Từ `frontend/`, dùng Node theo `../.nvmrc`, chạy `npm ci` rồi `npm run dev`. Vite mặc định chuyển tiếp `/api` tới `http://localhost:8080`. Đặt `NUTRICARE_API_PROXY_TARGET` nếu backend dev dùng cổng khác. Khi triển khai, phục vụ ứng dụng và chuyển tiếp `/api` trên cùng origin HTTPS. Các URL React Router cần trả về `index.html` khi tải trực tiếp.

## Cấu hình Auth

- `AUTH_JWT_SECRET` chứa khóa tối thiểu 32 byte ngẫu nhiên, mã hóa Base64 chuẩn. Bắt buộc ngoài profile `dev` và `test`. Dùng cùng khóa trên mọi instance. Nếu để trống trong dev, access token và mã OTP đang chờ mất hiệu lực khi khởi động lại.
- `AUTH_OTP_EMAIL_URL` và `AUTH_OTP_SMS_URL` là endpoint HTTPS của dịch vụ gửi mã. Backend gửi POST JSON gồm `channel` (`EMAIL` hoặc `SMS`), `destination`, `purpose` (`verify-email`, `verify-phone`, `reset-password`) và `code`, xác thực bằng `Authorization: Bearer <AUTH_OTP_PROVIDER_TOKEN>`. Gateway chịu trách nhiệm chuyển mã tới người nhận và trả 2xx khi nhận yêu cầu. DTO phản hồi và log ứng dụng không chứa mã.
- Bộ giới hạn theo IP đọc địa chỉ nguồn từ máy chủ. Khi triển khai qua reverse proxy, cấu hình ứng dụng chỉ chấp nhận thông tin địa chỉ chuyển tiếp từ proxy tin cậy.
- Access token chỉ nằm trong bộ nhớ trình duyệt. Refresh token dùng cookie HttpOnly, SameSite=Strict, Secure và bị xoay vòng mỗi lần refresh. Chỉ profile dev/test mới chấp nhận `AUTH_SECURE_COOKIE=false` cho HTTP cục bộ.
- Với `POST /auth/verify-phone` (Bearer của bệnh nhân), gửi `{}` để nhận mã rồi `{ "code": "…" }` để xác minh. Với `POST /auth/forgot-password`, gửi `{ "email": "…" }` để nhận mã rồi gửi cùng email, `code` và `newPassword` để đặt lại. Tất cả endpoint nằm dưới `/api/v1`.

## Gắn feature vào portal

- Tạo `src/features/<feature>/routes.tsx` và export `routes` kiểu `FeatureRoutes`. Mỗi khóa là role, mỗi path tương đối theo cổng tương ứng (`/patient`, `/doctor`, `/head-doctor`, `/admin`).
- Tạo `src/features/<feature>/dashboard.ts` và export `widgets` kiểu `DashboardWidget[]`. Mỗi widget có `id` duy nhất, `slot` (`SCR-PAT-01`, `SCR-DOC-01`, `SCR-ADM-00`) và `Component`. Router và dashboard tự nạp các export theo quy ước này.
- Import `apiClient` từ `@/services/apiClient` để gọi API có Bearer và xử lý refresh. Cảnh báo sức khỏe chỉ hiển thị theo ngưỡng do module nghiệp vụ cấu hình.

## Kiểm thử

Frontend dùng `npm run lint`, `npm test` và `npm run build`. Backend Auth dùng PostgreSQL 17 riêng với `AUTH_TEST_DATABASE_URL`, `AUTH_TEST_DATABASE_USERNAME` và `AUTH_TEST_DATABASE_PASSWORD`. Test bật V1–V3 và dùng bộ gửi OTP giả. GitHub Actions cấp PostgreSQL riêng cho mỗi lần chạy.
