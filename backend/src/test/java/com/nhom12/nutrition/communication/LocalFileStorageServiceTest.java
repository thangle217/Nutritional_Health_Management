package com.nhom12.nutrition.communication;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.nhom12.nutrition.communication.FileStorageService.StoredFile;
import com.nhom12.nutrition.shared.error.BusinessException;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockMultipartFile;

class LocalFileStorageServiceTest {

    @TempDir
    Path tempDir;

    @Test
    void storesAllowedFileWithUuidObjectKeyAndLoadsIt() throws Exception {
        LocalFileStorageService storage = new LocalFileStorageService(tempDir.toString());
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "../../evil-name.pdf",
                "application/pdf",
                "hello-pdf".getBytes()
        );

        StoredFile stored = storage.store(file);

        assertThat(stored.objectKey()).endsWith(".pdf");
        assertThat(stored.objectKey()).doesNotContain("evil-name");
        assertThat(stored.objectKey()).doesNotContain("..");
        assertThat(stored.fileName()).isEqualTo("evil-name.pdf");
        assertThat(Files.exists(tempDir.resolve(stored.objectKey()))).isTrue();

        Resource loaded = storage.load(stored.objectKey());
        assertThat(loaded.exists()).isTrue();
    }

    @Test
    void rejectsUnsupportedMimeType() {
        LocalFileStorageService storage = new LocalFileStorageService(tempDir.toString());
        MockMultipartFile exe = new MockMultipartFile(
                "file",
                "payload.exe",
                "application/octet-stream",
                "MZ".getBytes()
        );

        assertThatThrownBy(() -> storage.store(exe))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> {
                    BusinessException be = (BusinessException) ex;
                    assertThat(be.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
                    assertThat(be.getCode()).isEqualTo("UNSUPPORTED_FILE_TYPE");
                });
    }

    @Test
    void rejectsFileLargerThanOneMegabyte() {
        LocalFileStorageService storage = new LocalFileStorageService(tempDir.toString());
        byte[] oversized = new byte[1_048_577];
        MockMultipartFile png = new MockMultipartFile("file", "big.png", "image/png", oversized);

        assertThatThrownBy(() -> storage.store(png))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> {
                    BusinessException be = (BusinessException) ex;
                    assertThat(be.getStatus()).isEqualTo(HttpStatus.PAYLOAD_TOO_LARGE);
                    assertThat(be.getCode()).isEqualTo("FILE_TOO_LARGE");
                });
    }
}
