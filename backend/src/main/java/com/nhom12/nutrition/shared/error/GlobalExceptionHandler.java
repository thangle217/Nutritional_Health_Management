package com.nhom12.nutrition.shared.error;

import java.sql.SQLException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);
    private static final Pattern CONSTRAINT_PATTERN = Pattern.compile("constraint \"([^\"]+)\"");
    private static final Pattern NULL_COLUMN_PATTERN = Pattern.compile("null value in column \"([^\"]+)\"");

    private static final Map<String, String> UNIQUE_CONSTRAINT_MESSAGES = Map.of(
            "app_user_email_key", "Email này đã được đăng ký cho tài khoản khác.",
            "assignment_current_patient_uq", "Bệnh nhân đã có phân công bác sĩ hiện hành.",
            "assignment_active_slot_uq", "Suất theo dõi này đã có bệnh nhân khác sử dụng.",
            "patient_intake_open_uq", "Bệnh nhân đang có một hồ sơ tiếp nhận đang mở.",
            "food_group_name_key", "Tên nhóm thực phẩm này đã tồn tại.",
            "prescription_day_version_id_plan_date_key", "Ngày này đã tồn tại trong phiên bản phiếu thực đơn.",
            "applied_prescription_day_pkey", "Bệnh nhân đã có phiếu chỉ định khác áp dụng cho ngày này."
    );

    private static final Map<String, String> FOREIGN_KEY_MESSAGES = Map.ofEntries(
            Map.entry("appointment_patient_id_fkey", "Không tìm thấy hồ sơ bệnh nhân khi đặt lịch khám."),
            Map.entry("appointment_confirmed_doctor_id_fkey", "Không tìm thấy bác sĩ được chọn cho lịch khám."),
            Map.entry("notification_appointment_id_fkey", "Chưa tìm thấy bản ghi lịch khám để gửi thông báo liên quan (lỗi đồng bộ dữ liệu)."),
            Map.entry("assignment_doctor_id_fkey", "Không tìm thấy bác sĩ được phân công."),
            Map.entry("assignment_patient_id_fkey", "Không tìm thấy hồ sơ bệnh nhân được phân công."),
            Map.entry("food_version_food_group_id_fkey", "Nhóm thực phẩm đã chọn không tồn tại."),
            Map.entry("prescription_item_food_version_id_fkey", "Món ăn đã chọn không còn tồn tại trong danh mục."),
            Map.entry("health_declaration_condition_id_fkey", "Bệnh lý đã chọn không tồn tại trong danh mục."),
            Map.entry("health_declaration_allergen_id_fkey", "Dị nguyên đã chọn không tồn tại trong danh mục."),
            Map.entry("tracking_pause_assignment_id_patient_id_fkey", "Phân công theo dõi không khớp với bệnh nhân."),
            Map.entry("appointment_assignment_id_patient_id_fkey", "Phân công theo dõi không khớp với hồ sơ bệnh nhân khi đặt lịch.")
    );

    private static final Map<String, String> COLUMN_LABELS = Map.ofEntries(
            Map.entry("full_name", "Họ và tên"),
            Map.entry("email", "Email"),
            Map.entry("phone", "Số điện thoại"),
            Map.entry("name", "Tên"),
            Map.entry("reason", "Lý do"),
            Map.entry("start_date", "Ngày bắt đầu"),
            Map.entry("end_date", "Ngày kết thúc"),
            Map.entry("period_start", "Ngày bắt đầu kỳ chỉ định"),
            Map.entry("period_end", "Ngày kết thúc kỳ chỉ định"),
            Map.entry("food_group_id", "Nhóm thực phẩm"),
            Map.entry("patient_id", "Bệnh nhân"),
            Map.entry("doctor_id", "Bác sĩ"),
            Map.entry("quantity", "Số lượng"),
            Map.entry("unit", "Đơn vị"),
            Map.entry("kcal", "Năng lượng (kcal)")
    );

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ApiErrorResponse> handleValidation(MethodArgumentNotValidException ex) {
        Map<String, String> fieldErrors = new LinkedHashMap<>();
        List<String> summary = new ArrayList<>();
        for (FieldError err : ex.getBindingResult().getFieldErrors()) {
            String msg = err.getDefaultMessage() == null ? "không hợp lệ" : err.getDefaultMessage();
            fieldErrors.putIfAbsent(err.getField(), msg);
            if (summary.size() < 3) {
                String entry = err.getField() + ": " + msg;
                if (!summary.contains(entry)) {
                    summary.add(entry);
                }
            }
        }
        String topMessage = summary.isEmpty()
                ? "Dữ liệu không hợp lệ."
                : "Dữ liệu không hợp lệ: " + String.join("; ", summary);
        return build(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", topMessage, fieldErrors);
    }

    @ExceptionHandler(BusinessException.class)
    public ResponseEntity<ApiErrorResponse> handleBusiness(BusinessException ex) {
        return build(ex.getStatus(), ex.getCode(), ex.getMessage(), null);
    }

    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<ApiErrorResponse> handleAccessDenied(AccessDeniedException ex) {
        return build(HttpStatus.FORBIDDEN, "FORBIDDEN", "Bạn không có quyền thực hiện thao tác này", null);
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<ApiErrorResponse> handleDataIntegrity(DataIntegrityViolationException ex) {
        SQLException sqlEx = extractSqlException(ex);
        String sqlState = sqlEx != null ? sqlEx.getSQLState() : null;
        String rawMsg = sqlEx != null ? sqlEx.getMessage() : ex.getMessage();
        String constraint = extractMatch(CONSTRAINT_PATTERN, rawMsg);

        log.warn("Data integrity violation: sqlState={}, constraint={}, message={}", sqlState, constraint, rawMsg);

        if ("42501".equals(sqlState)) {
            return build(HttpStatus.FORBIDDEN, "FORBIDDEN", "Không đủ quyền thực hiện thao tác trên dữ liệu y khoa", null);
        }
        if ("23505".equals(sqlState)) {
            String msg = mapUniqueConstraintMessage(sqlEx, constraint);
            return build(HttpStatus.CONFLICT, "CONFLICT", msg, null);
        }
        if ("23503".equals(sqlState)) {
            String msg = mapForeignKeyMessage(constraint);
            return build(HttpStatus.BAD_REQUEST, "BUSINESS_RULE_VIOLATION", msg, null);
        }
        if ("23502".equals(sqlState)) {
            String column = extractMatch(NULL_COLUMN_PATTERN, rawMsg);
            String msg = column != null
                    ? "Thiếu thông tin bắt buộc: " + COLUMN_LABELS.getOrDefault(column, column) + "."
                    : "Thiếu thông tin bắt buộc ở một hoặc nhiều trường dữ liệu.";
            return build(HttpStatus.BAD_REQUEST, "BUSINESS_RULE_VIOLATION", msg, null);
        }
        if ("23514".equals(sqlState)) {
            String msg = mapCheckConstraintMessage(sqlEx, constraint);
            return build(HttpStatus.BAD_REQUEST, "BUSINESS_RULE_VIOLATION", msg, null);
        }
        return build(HttpStatus.BAD_REQUEST, "DATA_INTEGRITY_ERROR", "Yêu cầu không hợp lệ đối với ràng buộc dữ liệu", null);
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiErrorResponse> handleUnexpected(Exception ex) {
        String traceId = UUID.randomUUID().toString();
        log.error("Unhandled exception [traceId={}]", traceId, ex);
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(
                new ApiErrorResponse(Instant.now(), 500, "INTERNAL_ERROR", "Đã xảy ra lỗi hệ thống", null, traceId)
        );
    }

    private ResponseEntity<ApiErrorResponse> build(HttpStatus status, String code, String message, Map<String, String> fieldErrors) {
        return ResponseEntity.status(status).body(
                new ApiErrorResponse(Instant.now(), status.value(), code, message, fieldErrors, UUID.randomUUID().toString())
        );
    }

    private SQLException extractSqlException(Throwable ex) {
        Throwable cur = ex;
        while (cur != null) {
            if (cur instanceof SQLException sqlEx && sqlEx.getSQLState() != null) {
                return sqlEx;
            }
            cur = cur.getCause();
        }
        return null;
    }

    private String extractMatch(Pattern pattern, String raw) {
        if (raw == null) return null;
        Matcher matcher = pattern.matcher(raw);
        return matcher.find() ? matcher.group(1) : null;
    }

    private String mapUniqueConstraintMessage(SQLException sqlEx, String constraint) {
        String knownProc = mapKnownProcedureMessage(sqlEx);
        if (knownProc != null) return knownProc;
        if (constraint != null) {
            String mapped = UNIQUE_CONSTRAINT_MESSAGES.get(constraint);
            if (mapped != null) return mapped;
            return "Dữ liệu bị trùng lặp (" + constraint + ").";
        }
        return "Dữ liệu bị trùng hoặc xung đột lịch hiệu lực.";
    }

    private String mapForeignKeyMessage(String constraint) {
        if (constraint != null) {
            String mapped = FOREIGN_KEY_MESSAGES.get(constraint);
            if (mapped != null) return mapped;
            return "Dữ liệu liên kết không tồn tại hoặc không khớp (ràng buộc: " + constraint + ").";
        }
        return "Dữ liệu liên kết không tồn tại hoặc không khớp.";
    }

    private String mapCheckConstraintMessage(SQLException sqlEx, String constraint) {
        String knownProc = mapKnownProcedureMessage(sqlEx);
        if (knownProc != null) return knownProc;
        if (constraint != null) {
            if (constraint.startsWith("appointment_check")) {
                return "Khoảng thời gian lịch hẹn hoặc trạng thái xác nhận không hợp lệ.";
            }
            if (constraint.startsWith("tracking_pause_check")) {
                return "Ngày kết thúc tạm dừng phải lớn hơn hoặc bằng ngày bắt đầu.";
            }
            if (constraint.startsWith("prescription_check")) {
                return "Kỳ chỉ định thực đơn phải nằm trong khoảng từ 7 đến 30 ngày.";
            }
            if (constraint.startsWith("prescription_version_check") || constraint.contains("protein_percent")) {
                return "Tổng tỷ lệ đạm, tinh bột và chất béo của phiếu thực đơn không hợp lệ.";
            }
            if (constraint.startsWith("food_version_")) {
                return "Chỉ số dinh dưỡng món ăn không được âm và khối lượng gốc phải lớn hơn 0.";
            }
            if (constraint.startsWith("vital_measurement_")) {
                return "Chỉ số sinh hiệu nhập vào nằm ngoài phạm vi hợp lệ.";
            }
            if (constraint.startsWith("assignment_")) {
                return "Trạng thái phân công và suất theo dõi không khớp.";
            }
            return "Dữ liệu không hợp lệ theo điều kiện kiểm tra (" + constraint + ").";
        }
        return "Dữ liệu không hợp lệ theo điều kiện kiểm tra của hệ thống.";
    }

    private String mapKnownProcedureMessage(SQLException sqlEx) {
        String raw = sqlEx != null ? sqlEx.getMessage() : null;
        if (raw == null) return null;
        if (raw.contains("Each day of the selected period must contain meal items")) {
            return "Mỗi ngày trong kỳ chỉ định phải có ít nhất 1 món ăn trước khi ban hành.";
        }
        if (raw.contains("Invalid effective range or version state")) {
            return "Khoảng thời gian hiệu lực hoặc trạng thái phiên bản phiếu không hợp lệ.";
        }
        if (raw.contains("Cannot change a day that already has a journal")) {
            return "Không thể áp dụng lên ngày bệnh nhân đã ghi nhật ký ăn uống.";
        }
        if (raw.contains("Unavailable food, obsolete catalog version or invalid unit")) {
            return "Có món ăn ngừng cung cấp, phiên bản cũ hoặc đơn vị không hợp lệ (hãy dùng G/ML hoặc đơn vị quy đổi đã khai báo).";
        }
        if (raw.contains("Allergy conflict requires review or blocks publication")) {
            return "Phiếu có món xung đột dị ứng của bệnh nhân, cần xử lý trước khi ban hành.";
        }
        if (raw.contains("Food restriction prohibits publication or requires a signed note")) {
            return "Có món hạn chế chưa có lý do và hướng dẫn bệnh nhân hoặc bị cấm ban hành.";
        }
        if (raw.contains("A different prescription already applies on this day")) {
            return "Bệnh nhân đã có phiếu chỉ định khác áp dụng trong khoảng ngày này.";
        }
        if (raw.contains("Cannot cancel prescription on or after period_start")) {
            return "Không thể hủy phiếu từ ngày bắt đầu trở đi; vui lòng chọn Dừng sớm.";
        }
        if (raw.contains("Only ISSUED or EXPIRED prescriptions can be stopped early")) {
            return "Chỉ có thể dừng sớm phiếu đã ban hành hoặc đã hết hạn.";
        }
        return null;
    }
}
