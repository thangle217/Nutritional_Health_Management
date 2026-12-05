package com.nhom12.nutrition.communication;

import org.springframework.core.io.Resource;
import org.springframework.web.multipart.MultipartFile;

/**
 * Dịch vụ lưu trữ và đọc tệp đính kèm an toàn.
 */
public interface FileStorageService {

    StoredFile store(MultipartFile file);

    Resource load(String objectKey);

    void deleteQuietly(String objectKey);

    record StoredFile(String objectKey, String fileName, String mimeType, long sizeBytes) {
    }
}
