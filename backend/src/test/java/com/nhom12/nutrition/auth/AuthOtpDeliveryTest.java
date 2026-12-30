package com.nhom12.nutrition.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

import com.nhom12.nutrition.shared.error.BusinessException;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpStatus;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mock.env.MockEnvironment;

class AuthOtpDeliveryTest {

    @Test
    void allowsDevFallbackWhenWebhookOrTokenMissingInDevProfile() {
        MockEnvironment env = new MockEnvironment();
        env.setActiveProfiles("dev");
        AuthOtpDelivery delivery = new AuthOtpDelivery(env, "", "", "");

        assertThatCode(() -> {
            delivery.requireAvailable("EMAIL");
            delivery.requireAvailable("SMS");
            delivery.send("EMAIL", "a@b.com", "verify-email", "123456");
        }).doesNotThrowAnyException();
    }

    @Test
    void sendsRealEmailViaSmtpWhenConfigured() {
        MockEnvironment env = new MockEnvironment();
        env.setActiveProfiles("prod");
        JavaMailSender sender = mock(JavaMailSender.class);
        AuthOtpDelivery delivery = new AuthOtpDelivery(
                env, sender, "nutricare@gmail.com", "app-password-16", "", "", "", "");

        assertThatCode(() -> delivery.requireAvailable("EMAIL")).doesNotThrowAnyException();
        delivery.send("EMAIL", "patient@example.com", "verify-email", "654321");

        ArgumentCaptor<SimpleMailMessage> captor = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(sender).send(captor.capture());
        SimpleMailMessage msg = captor.getValue();
        assertThat(msg.getFrom()).isEqualTo("nutricare@gmail.com");
        assertThat(msg.getTo()).containsExactly("patient@example.com");
        assertThat(msg.getSubject()).contains("[NutriCare]");
        assertThat(msg.getText()).contains("654321");
    }

    @Test
    void rejectsMissingWebhookOutsideDevProfile() {
        MockEnvironment env = new MockEnvironment();
        env.setActiveProfiles("prod");
        AuthOtpDelivery delivery = new AuthOtpDelivery(env, "", "", "");

        assertThatThrownBy(() -> delivery.requireAvailable("EMAIL"))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> {
                    BusinessException biz = (BusinessException) ex;
                    assertThat(biz.getStatus()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
                    assertThat(biz.getCode()).isEqualTo("OTP_DELIVERY_UNAVAILABLE");
                });

        assertThatThrownBy(() -> delivery.send("EMAIL", "a@b.com", "verify-email", "123456"))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> {
                    BusinessException biz = (BusinessException) ex;
                    assertThat(biz.getStatus()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
                    assertThat(biz.getCode()).isEqualTo("OTP_DELIVERY_UNAVAILABLE");
                });
    }

    @Test
    void failsClosedWhenNonHttpsUrlIsConfiguredWithTokenInDevProfile() {
        MockEnvironment env = new MockEnvironment();
        env.setActiveProfiles("dev");
        AuthOtpDelivery delivery = new AuthOtpDelivery(env, "http://insecure.example/otp", "", "secret-token");

        assertThatThrownBy(() -> delivery.requireAvailable("EMAIL"))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> {
                    BusinessException biz = (BusinessException) ex;
                    assertThat(biz.getStatus()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
                    assertThat(biz.getCode()).isEqualTo("OTP_DELIVERY_UNAVAILABLE");
                });
    }
}
