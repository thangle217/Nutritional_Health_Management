package com.nhom12.nutrition.auth;

import com.nhom12.nutrition.shared.error.BusinessException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(value = "/api/v1/auth", consumes = MediaType.APPLICATION_JSON_VALUE)
public class AuthController {

    private static final String COOKIE = "nutricare_refresh";
    private final AuthService service;
    private final AuthRequestLimiter limiter;
    private final boolean secureCookie;

    public AuthController(AuthService service, AuthRequestLimiter limiter, Environment environment,
                          @Value("${AUTH_SECURE_COOKIE:true}") boolean secureCookie) {
        this.service = service;
        this.limiter = limiter;
        this.secureCookie = secureCookie || !environment.matchesProfiles("dev", "test");
    }

    @PostMapping("/register")
    ResponseEntity<Void> register(@Valid @RequestBody AuthDtos.Register body, HttpServletRequest request) {
        limiter.check(request.getRemoteAddr());
        service.register(body);
        return ResponseEntity.status(HttpStatus.CREATED).build();
    }

    @PostMapping("/login")
    ResponseEntity<AuthDtos.Session> login(@Valid @RequestBody AuthDtos.Login body, HttpServletRequest request) {
        limiter.check(request.getRemoteAddr());
        return session(service.login(body));
    }

    @PostMapping("/refresh")
    ResponseEntity<AuthDtos.Session> refresh(@CookieValue(name = COOKIE, required = false) String refresh) {
        return session(service.refresh(refresh));
    }

    @PostMapping("/logout")
    ResponseEntity<Void> logout(@CookieValue(name = COOKIE, required = false) String refresh) {
        service.logout(refresh);
        return cleared();
    }

    @PostMapping("/verify-email")
    ResponseEntity<Void> verifyEmail(@Valid @RequestBody AuthDtos.VerifyEmail body, HttpServletRequest request) {
        limiter.check(request.getRemoteAddr());
        service.verifyEmail(body);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/resend-email-otp")
    ResponseEntity<Void> resendEmail(@Valid @RequestBody AuthDtos.EmailAddress body, HttpServletRequest request) {
        limiter.check(request.getRemoteAddr());
        service.resendEmail(body);
        return ResponseEntity.accepted().build();
    }

    @PreAuthorize("hasRole('PATIENT')")
    @PostMapping("/verify-phone")
    ResponseEntity<Void> verifyPhone(@AuthenticationPrincipal CurrentUser user, @Valid @RequestBody AuthDtos.VerifyPhone body,
                                     HttpServletRequest request) {
        limiter.check(request.getRemoteAddr());
        service.verifyPhone(user, body);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/change-password")
    ResponseEntity<Void> changePassword(@AuthenticationPrincipal CurrentUser user,
                                        @Valid @RequestBody AuthDtos.ChangePassword body, HttpServletRequest request) {
        limiter.check(request.getRemoteAddr());
        if (user == null) {
            throw new BusinessException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Yêu cầu đăng nhập");
        }
        service.changePassword(user, body);
        return cleared();
    }

    @PostMapping("/forgot-password")
    ResponseEntity<Void> forgotPassword(@Valid @RequestBody AuthDtos.ForgotPassword body, HttpServletRequest request) {
        limiter.check(request.getRemoteAddr());
        service.forgotPassword(body);
        return body.code() == null ? ResponseEntity.accepted().build() : ResponseEntity.noContent().build();
    }

    private ResponseEntity<AuthDtos.Session> session(AuthService.IssuedSession issued) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .header(HttpHeaders.SET_COOKIE, cookie(issued.refreshToken(), AuthTokens.REFRESH_SECONDS).toString())
                .body(issued.response());
    }

    private ResponseEntity<Void> cleared() {
        return ResponseEntity.noContent().cacheControl(CacheControl.noStore())
                .header(HttpHeaders.SET_COOKIE, cookie("", 0).toString()).build();
    }

    private ResponseCookie cookie(String value, long maxAge) {
        return ResponseCookie.from(COOKIE, value).httpOnly(true).secure(secureCookie)
                .sameSite("Strict").path("/api/v1/auth").maxAge(maxAge).build();
    }
}
