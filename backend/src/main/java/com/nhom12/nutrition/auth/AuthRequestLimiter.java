package com.nhom12.nutrition.auth;

import com.nhom12.nutrition.shared.error.BusinessException;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

@Component
public class AuthRequestLimiter {

    private static final long WINDOW_SECONDS = 60;
    private static final int MAX_ORIGINS = 10_000;
    private final Map<String, Window> windows = new HashMap<>();
    private long nextCleanup;

    synchronized void check(String origin) {
        long now = Instant.now().getEpochSecond();
        if (now >= nextCleanup) {
            windows.values().removeIf(window -> window.until <= now);
            nextCleanup = now + WINDOW_SECONDS;
        }
        Window window = windows.get(origin);
        if (window == null && windows.size() >= MAX_ORIGINS) {
            throw limited();
        }
        if (window == null || window.until <= now) {
            window = new Window(now + WINDOW_SECONDS);
            windows.put(origin, window);
        }
        if (window.requests >= 20) {
            throw limited();
        }
        window.requests++;
    }

    private BusinessException limited() {
        return new BusinessException(HttpStatus.TOO_MANY_REQUESTS, "AUTH_RATE_LIMIT", "Quá nhiều yêu cầu. Vui lòng thử lại sau.");
    }

    private static class Window {
        final long until;
        int requests;

        Window(long until) {
            this.until = until;
        }
    }
}
