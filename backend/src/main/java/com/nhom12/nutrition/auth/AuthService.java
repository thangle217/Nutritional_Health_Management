package com.nhom12.nutrition.auth;

import com.nhom12.nutrition.shared.error.BusinessException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.Locale;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    private static final String VERIFY_EMAIL = "verify-email";
    private static final String VERIFY_PHONE = "verify-phone";
    private static final String RESET_PASSWORD = "reset-password";
    private static final int MAX_ATTEMPTS = 5;
    private final AuthStore store;
    private final AuthTokens tokens;
    private final AuthOtpDelivery delivery;
    private final PasswordEncoder passwords;
    private final String dummyHash;

    public AuthService(AuthStore store, AuthTokens tokens, AuthOtpDelivery delivery, PasswordEncoder passwords) {
        this.store = store;
        this.tokens = tokens;
        this.delivery = delivery;
        this.passwords = passwords;
        this.dummyHash = passwords.encode(tokens.refreshToken());
    }

    @Transactional
    public void register(AuthDtos.Register request) {
        delivery.requireAvailable("EMAIL");
        String email = normalize(request.email());
        if (store.lockByEmail(email).isPresent()) {
            throw new BusinessException(HttpStatus.CONFLICT, "EMAIL_IN_USE", "Email đã được sử dụng.");
        }
        var account = store.register(UUID.randomUUID(), request.fullName().strip(), email,
                request.phone(), passwords.encode(password(request.password())));
        sendChallenge(account, VERIFY_EMAIL, "EMAIL", account.email());
    }

    @Transactional(noRollbackFor = RecordedRejection.class)
    public IssuedSession login(AuthDtos.Login request) {
        String password = password(request.password());
        var account = store.lockByEmail(normalize(request.email())).orElse(null);
        if (account == null) {
            passwords.matches(password, dummyHash);
            throw invalidLogin();
        }
        Instant now = Instant.now();
        if (account.status() == UserStatus.LOCKED || (account.lockedUntil() != null && now.isBefore(account.lockedUntil()))) {
            throw temporaryLock();
        }
        if (!passwords.matches(password, account.passwordHash())) {
            int count = account.lockedUntil() == null ? account.failures() + 1 : 1;
            boolean lock = count >= MAX_ATTEMPTS;
            store.recordLoginFailure(account.id(), count, lock ? now.plusSeconds(900) : null);
            throw lock ? temporaryLock() : invalidLogin();
        }
        if (pendingEmail(account)) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "EMAIL_NOT_VERIFIED", "Vui lòng xác minh email trước khi đăng nhập.");
        }
        requireActive(account);
        store.recordLoginSuccess(account.id(), now);
        return issue(account, null, now);
    }

    @Transactional
    public IssuedSession refresh(String refreshToken) {
        String digest = refreshDigest(refreshToken);
        var candidate = store.session(digest, false).orElseThrow(AuthService::invalidSession);
        var account = store.lockById(candidate.userId()).orElseThrow(AuthService::invalidSession);
        var session = store.session(digest, true).orElseThrow(AuthService::invalidSession);
        Instant now = Instant.now();
        if (account.status() != UserStatus.ACTIVE || session.revokedAt() != null || !now.isBefore(session.expiresAt())) {
            throw invalidSession();
        }
        store.revoke(session.id(), now);
        return issue(account, session.id(), now);
    }

    @Transactional
    public void logout(String refreshToken) {
        if (refreshToken == null || !refreshToken.matches("[A-Za-z0-9_-]{43}")) {
            return;
        }
        store.session(tokens.digestRefresh(refreshToken), false).ifPresent(session -> {
            store.lockById(session.userId());
            store.revoke(session.id(), Instant.now());
        });
    }

    @Transactional(noRollbackFor = RecordedRejection.class)
    public void verifyEmail(AuthDtos.VerifyEmail request) {
        var account = store.lockByEmail(normalize(request.email())).filter(this::pendingEmail)
                .orElseThrow(AuthService::invalidCode);
        verifyChallenge(account, VERIFY_EMAIL, "EMAIL", request.code());
        store.verifyEmail(account.id());
    }

    @Transactional
    public void resendEmail(AuthDtos.EmailAddress request) {
        delivery.requireAvailable("EMAIL");
        store.lockByEmail(normalize(request.email())).filter(this::pendingEmail).ifPresent(
                account -> sendChallenge(account, VERIFY_EMAIL, "EMAIL", account.email()));
    }

    @Transactional(noRollbackFor = RecordedRejection.class)
    public void verifyPhone(CurrentUser user, AuthDtos.VerifyPhone request) {
        var account = store.lockById(user.userId()).orElseThrow(AuthService::invalidSession);
        requireActive(account);
        if (account.phoneVerified()) {
            return;
        }
        if (request.code() == null) {
            sendChallenge(account, VERIFY_PHONE, "SMS", account.phone());
            return;
        }
        verifyChallenge(account, VERIFY_PHONE, "SMS", request.code());
        store.verifyPhone(account.id());
    }

    @Transactional
    public void changePassword(CurrentUser user, AuthDtos.ChangePassword request) {
        var account = store.lockById(user.userId()).orElseThrow(AuthService::invalidSession);
        requireActive(account);
        if (!passwords.matches(password(request.currentPassword()), account.passwordHash())) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "INCORRECT_PASSWORD", "Mật khẩu hiện tại không đúng.");
        }
        store.setPassword(account.id(), passwords.encode(password(request.newPassword())));
        store.challenge(account.id(), "EMAIL", account.email(), RESET_PASSWORD).filter(challenge -> challenge.consumedAt() == null)
                .ifPresent(challenge -> store.consumeChallenge(challenge.id()));
    }

    @Transactional(noRollbackFor = RecordedRejection.class)
    public void forgotPassword(AuthDtos.ForgotPassword request) {
        if ((request.code() == null) != (request.newPassword() == null)) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "RESET_FIELDS_REQUIRED", "Nhập mã xác minh và mật khẩu mới.");
        }
        if (request.code() == null) {
            delivery.requireAvailable("EMAIL");
            store.lockByEmail(normalize(request.email())).filter(this::canReset)
                    .ifPresent(account -> sendChallenge(account, RESET_PASSWORD, "EMAIL", account.email()));
            return;
        }
        String newPassword = password(request.newPassword());
        var account = store.lockByEmail(normalize(request.email())).filter(this::canReset).orElseThrow(AuthService::invalidCode);
        verifyChallenge(account, RESET_PASSWORD, "EMAIL", request.code());
        store.setPassword(account.id(), passwords.encode(newPassword));
    }

    private IssuedSession issue(AuthStore.Account account, UUID from, Instant now) {
        UUID id = UUID.randomUUID();
        String refreshToken = tokens.refreshToken();
        store.insertSession(id, account.id(), tokens.digestRefresh(refreshToken), now, from);
        return new IssuedSession(new AuthDtos.Session(tokens.issue(account.id(), id, now),
                AuthTokens.ACCESS_SECONDS, store.user(account, id)), refreshToken);
    }

    private void sendChallenge(AuthStore.Account account, String purpose, String channel, String destination) {
        Instant now = Instant.now();
        var previous = store.challenge(account.id(), channel, destination, purpose);
        if (previous.isPresent() && now.isBefore(previous.get().createdAt().plusSeconds(60))) {
            return;
        }
        UUID id = UUID.randomUUID();
        String code = tokens.otp();
        store.insertChallenge(id, account.id(), channel, destination, tokens.digestOtp(purpose, id, code), now);
        delivery.send(channel, destination, purpose, code);
    }

    private void verifyChallenge(AuthStore.Account account, String purpose, String channel, String code) {
        String destination = "EMAIL".equals(channel) ? account.email() : account.phone();
        var challenge = store.challenge(account.id(), channel, destination, purpose).orElseThrow(AuthService::invalidCode);
        if (challenge.consumedAt() != null || challenge.attempts() >= MAX_ATTEMPTS
                || !Instant.now().isBefore(challenge.expiresAt())) {
            throw invalidCode();
        }
        String candidate = tokens.digestOtp(purpose, challenge.id(), code);
        if (!MessageDigest.isEqual(candidate.getBytes(StandardCharsets.US_ASCII),
                challenge.digest().getBytes(StandardCharsets.US_ASCII))) {
            store.failedChallenge(challenge.id());
            throw invalidCode();
        }
        store.consumeChallenge(challenge.id());
    }

    private String refreshDigest(String value) {
        if (value == null || !value.matches("[A-Za-z0-9_-]{43}")) {
            throw invalidSession();
        }
        return tokens.digestRefresh(value);
    }

    private boolean pendingEmail(AuthStore.Account account) {
        return account.role() == Role.PATIENT && account.status() == UserStatus.PENDING_APPROVAL && !account.emailVerified();
    }

    private boolean canReset(AuthStore.Account account) {
        return account.emailVerified() && account.status() == UserStatus.ACTIVE;
    }

    private void requireActive(AuthStore.Account account) {
        if (account.status() != UserStatus.ACTIVE) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "ACCOUNT_UNAVAILABLE", "Tài khoản hiện không thể truy cập.");
        }
    }

    private static String normalize(String email) {
        return email.strip().toLowerCase(Locale.ROOT);
    }

    private static String password(String value) {
        if (value.isBlank() || value.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_PASSWORD", "Mật khẩu phải hợp lệ và không quá 72 byte.");
        }
        return value;
    }

    private static RecordedRejection invalidLogin() {
        return new RecordedRejection(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "Email hoặc mật khẩu không đúng.");
    }

    private static RecordedRejection temporaryLock() {
        return new RecordedRejection(HttpStatus.TOO_MANY_REQUESTS, "LOGIN_LOCKED", "Tài khoản tạm khóa. Vui lòng thử lại sau.");
    }

    private static RecordedRejection invalidCode() {
        return new RecordedRejection(HttpStatus.BAD_REQUEST, "INVALID_OTP", "Mã xác minh không hợp lệ hoặc đã hết hạn.");
    }

    private static BusinessException invalidSession() {
        return new BusinessException(HttpStatus.UNAUTHORIZED, "INVALID_SESSION", "Phiên đăng nhập đã hết hiệu lực.");
    }

    static record IssuedSession(AuthDtos.Session response, String refreshToken) {
    }

    private static class RecordedRejection extends BusinessException {
        RecordedRejection(HttpStatus status, String code, String message) {
            super(status, code, message);
        }
    }
}
