package com.nhom12.nutrition.communication;

import com.nhom12.nutrition.shared.error.BusinessException;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.PathResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

/**
 * Lưu trữ tệp cục bộ với {@code objectKey} sinh bằng UUID, kiểm tra loại MIME và chặn path traversal.
 */
@Service
public class LocalFileStorageService implements FileStorageService {

    public static final long MAX_FILE_SIZE_BYTES = 1_048_576L;

    private static final Map<String, String> ALLOWED_MIME_EXTENSIONS = Map.of(
            "application/pdf", ".pdf",
            "image/jpeg", ".jpg",
            "image/png", ".png"
    );

    private final Path storageRoot;

    public LocalFileStorageService(@Value("${app.storage.root:./data/uploads}") String storageRoot) {
        this.storageRoot = Path.of(storageRoot).toAbsolutePath().normalize();
    }

    @Override
    public StoredFile store(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "EMPTY_FILE", "Tệp đính kèm không được để trống");
        }
        if (file.getSize() > MAX_FILE_SIZE_BYTES) {
            throw new BusinessException(
                    HttpStatus.PAYLOAD_TOO_LARGE,
                    "FILE_TOO_LARGE",
                    "Kích thước tệp vượt quá giới hạn 1 MB hiện tại"
            );
        }
        String mimeType = normalizeMimeType(file.getContentType());
        String extension = ALLOWED_MIME_EXTENSIONS.get(mimeType);
        if (extension == null) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "UNSUPPORTED_FILE_TYPE",
                    "Chỉ chấp nhận tệp định dạng PDF, JPG hoặc PNG"
            );
        }

        String safeFileName = sanitizeFileName(file.getOriginalFilename(), extension);
        String objectKey = UUID.randomUUID() + extension;
        Path target = resolveInsideRoot(objectKey);

        try {
            Files.createDirectories(storageRoot);
            try (InputStream in = file.getInputStream()) {
                Files.copy(in, target, StandardCopyOption.REPLACE_EXISTING);
            }
            return new StoredFile(objectKey, safeFileName, mimeType, file.getSize());
        } catch (IOException ex) {
            throw new BusinessException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "FILE_STORAGE_ERROR",
                    "Không thể lưu tệp đính kèm"
            );
        }
    }

    @Override
    public Resource load(String objectKey) {
        Path target = resolveInsideRoot(objectKey);
        if (!Files.exists(target) || !Files.isRegularFile(target) || !Files.isReadable(target)) {
            throw new BusinessException(
                    HttpStatus.NOT_FOUND,
                    "ATTACHMENT_FILE_MISSING",
                    "Không tìm thấy dữ liệu tệp trên hệ thống"
            );
        }
        return new PathResource(target);
    }

    @Override
    public void deleteQuietly(String objectKey) {
        if (objectKey == null || objectKey.isBlank()) {
            return;
        }
        try {
            Path target = resolveInsideRoot(objectKey);
            Files.deleteIfExists(target);
        } catch (RuntimeException | IOException ignored) {
            // Bỏ qua lỗi dọn dẹp tệp phụ trợ
        }
    }

    private Path resolveInsideRoot(String objectKey) {
        if (objectKey == null || objectKey.isBlank() || objectKey.contains("/") || objectKey.contains("\\")) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_OBJECT_KEY", "Định danh tệp không hợp lệ");
        }
        Path resolved = storageRoot.resolve(objectKey).normalize();
        if (!resolved.startsWith(storageRoot)) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_OBJECT_KEY", "Đường dẫn tệp không hợp lệ");
        }
        return resolved;
    }

    private String normalizeMimeType(String rawContentType) {
        if (rawContentType == null) {
            return "";
        }
        String base = rawContentType.split(";")[0].trim().toLowerCase(Locale.ROOT);
        return base;
    }

    private String sanitizeFileName(String originalFilename, String fallbackExt) {
        if (originalFilename == null || originalFilename.isBlank()) {
            return "attachment" + fallbackExt;
        }
        String leaf = Path.of(originalFilename).getFileName().toString();
        String cleaned = leaf.replaceAll("[\\r\\n\"\\\\/]+", "_").trim();
        if (cleaned.isBlank()) {
            return "attachment" + fallbackExt;
        }
        return cleaned.length() > 180 ? cleaned.substring(0, 180) : cleaned;
    }
}
