package com.nhom12.nutrition.auth;

import com.nhom12.nutrition.shared.error.BusinessException;
import java.net.URI;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

@Component
public class AuthOtpDelivery {

    private final String emailUrl;
    private final String smsUrl;
    private final String token;
    private final RestClient client;

    public AuthOtpDelivery(@Value("${AUTH_OTP_EMAIL_URL:}") String emailUrl,
                           @Value("${AUTH_OTP_SMS_URL:}") String smsUrl,
                           @Value("${AUTH_OTP_PROVIDER_TOKEN:}") String token) {
        this.emailUrl = emailUrl;
        this.smsUrl = smsUrl;
        this.token = token;
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(
                HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(3)).build());
        factory.setReadTimeout(Duration.ofSeconds(5));
        client = RestClient.builder().requestFactory(factory).build();
    }

    public void requireAvailable(String channel) {
        endpoint(channel);
    }

    public void send(String channel, String destination, String purpose, String code) {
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

    private URI endpoint(String channel) {
        String url = "EMAIL".equals(channel) ? emailUrl : smsUrl;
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
