package com.nhom12.nutrition.auth;

import com.nhom12.nutrition.shared.error.BusinessException;
import java.net.URI;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

@Component
public class AuthOtpDelivery {

    private static final Logger log = LoggerFactory.getLogger(AuthOtpDelivery.class);

    private final Environment environment;
    private final JavaMailSender mailSender;
    private final String smtpUsername;
    private final String smtpPassword;
    private final String smtpFrom;
    private final String emailUrl;
    private final String smsUrl;
    private final String token;
    private final RestClient client;

    @Autowired
    public AuthOtpDelivery(Environment environment,
                           ObjectProvider<JavaMailSender> mailSenderProvider,
                           @Value("${SMTP_USERNAME:}") String smtpUsername,
                           @Value("${SMTP_PASSWORD:}") String smtpPassword,
                           @Value("${SMTP_FROM:}") String smtpFrom,
                           @Value("${AUTH_OTP_EMAIL_URL:}") String emailUrl,
                           @Value("${AUTH_OTP_SMS_URL:}") String smsUrl,
                           @Value("${AUTH_OTP_PROVIDER_TOKEN:}") String token) {
        this(environment, mailSenderProvider.getIfAvailable(), smtpUsername, smtpPassword, smtpFrom,
                emailUrl, smsUrl, token);
    }

    public AuthOtpDelivery(Environment environment,
                           String emailUrl,
                           String smsUrl,
                           String token) {
        this(environment, (JavaMailSender) null, "", "", "", emailUrl, smsUrl, token);
    }

    AuthOtpDelivery(Environment environment,
                    JavaMailSender mailSender,
                    String smtpUsername,
                    String smtpPassword,
                    String smtpFrom,
                    String emailUrl,
                    String smsUrl,
                    String token) {
        this.environment = environment;
        this.mailSender = mailSender;
        this.smtpUsername = smtpUsername == null ? "" : smtpUsername.trim();
        this.smtpPassword = smtpPassword == null ? "" : smtpPassword.trim();
        this.smtpFrom = smtpFrom == null ? "" : smtpFrom.trim();
        this.emailUrl = emailUrl == null ? "" : emailUrl.trim();
        this.smsUrl = smsUrl == null ? "" : smsUrl.trim();
        this.token = token == null ? "" : token.trim();
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(
                HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(3)).build());
        factory.setReadTimeout(Duration.ofSeconds(5));
        client = RestClient.builder().requestFactory(factory).build();
    }

    public void requireAvailable(String channel) {
        if ("EMAIL".equals(channel) && isSmtpReady()) {
            return;
        }
        if (isDevFallback(channel)) {
            return;
        }
        endpoint(channel);
    }

    public void send(String channel, String destination, String purpose, String code) {
        if ("EMAIL".equals(channel) && isSmtpReady()) {
            sendSmtpEmail(destination, purpose, code);
            return;
        }
        if (isDevFallback(channel)) {
            log.warn("[DEV OTP] channel={} purpose={} destination={} code={}", channel, purpose, destination, code);
            return;
        }
        URI endpoint = endpoint(channel);
        try {
            var response = client.post().uri(endpoint).contentType(MediaType.APPLICATION_JSON)
                    .headers(headers -> headers.setBearerAuth(token))
                    .body(Map.of("channel", channel, "destination", destination, "purpose", purpose, "code", code))
                    .retrieve().toBodilessEntity();
            if (!response.getStatusCode().is2xxSuccessful()) {
                throw unavailable();
            }
        } catch (RestClientException ex) {
            throw unavailable();
        }
    }

    private void sendSmtpEmail(String destination, String purpose, String code) {
        try {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setFrom(smtpFrom.isBlank() ? smtpUsername : smtpFrom);
            message.setTo(destination);
            String subjectLabel = switch (purpose) {
                case "verify-email" -> "Mã xác minh đăng ký tài khoản";
                case "reset-password" -> "Mã đặt lại mật khẩu";
                default -> "Mã xác minh OTP của bạn";
            };
            message.setSubject("[NutriCare] " + subjectLabel);
            message.setText("""
                    Xin chào,

                    %s NutriCare của bạn là: %s

                    Mã có hiệu lực trong vòng 10 phút. Vui lòng không chia sẻ mã này cho bất kỳ ai.
                    Nếu bạn không yêu cầu thao tác này, hãy bỏ qua email này.

                    Trân trọng,
                    Hệ thống NutriCare — Nhóm 12
                    """.formatted(subjectLabel, code));
            mailSender.send(message);
            log.info("[SMTP OTP] Sent email OTP purpose={} destination={}", purpose, destination);
        } catch (MailException ex) {
            log.error("Không thể gửi email OTP qua SMTP tới {}: {}", destination, ex.getMessage());
            throw unavailable();
        }
    }

    private boolean isSmtpReady() {
        return mailSender != null && !smtpUsername.isBlank() && !smtpPassword.isBlank();
    }

    private boolean isDevFallback(String channel) {
        return environment.matchesProfiles("dev") && (token.isBlank() || channelUrl(channel).isBlank());
    }

    private String channelUrl(String channel) {
        return "EMAIL".equals(channel) ? emailUrl : smsUrl;
    }

    private URI endpoint(String channel) {
        String url = channelUrl(channel);
        try {
            URI endpoint = URI.create(url);
            if (token.isBlank() || !"https".equalsIgnoreCase(endpoint.getScheme())
                    || endpoint.getHost() == null || endpoint.getUserInfo() != null) {
                throw unavailable();
            }
            return endpoint;
        } catch (IllegalArgumentException ex) {
            throw unavailable();
        }
    }

    private BusinessException unavailable() {
        return new BusinessException(HttpStatus.SERVICE_UNAVAILABLE, "OTP_DELIVERY_UNAVAILABLE",
                "Chưa thể gửi mã xác minh. Vui lòng thử lại sau.");
    }
}
