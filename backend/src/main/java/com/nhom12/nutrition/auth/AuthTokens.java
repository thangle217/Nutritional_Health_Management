package com.nhom12.nutrition.auth;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

@Component
public class AuthTokens {

    static final long ACCESS_SECONDS = 900;
    static final long REFRESH_SECONDS = 7 * 24 * 3600;
    private static final String ISSUER = "nutricare";
    private static final Base64.Encoder ENCODER = Base64.getUrlEncoder().withoutPadding();
    private static final Base64.Decoder DECODER = Base64.getUrlDecoder();
    private static final String HEADER = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9";
    private final SecureRandom random = new SecureRandom();
    private final ObjectMapper mapper;
    private final SecretKeySpec key;

    public AuthTokens(ObjectMapper mapper, Environment environment,
                      @Value("${AUTH_JWT_SECRET:}") String secret) {
        this.mapper = mapper;
        byte[] material;
        if (secret.isBlank() && environment.matchesProfiles("dev", "test")) {
            material = random.generateSeed(32);
        } else {
            material = Base64.getDecoder().decode(secret);
            if (material.length < 32) {
                throw new IllegalStateException("AUTH_JWT_SECRET must encode at least 32 random bytes");
            }
        }
        key = new SecretKeySpec(material, "HmacSHA256");
    }

    String issue(UUID user, UUID session, Instant now) {
        try {
            byte[] claims = mapper.writeValueAsBytes(Map.of(
                    "iss", ISSUER, "aud", "nutricare-api", "sub", user.toString(), "sid", session.toString(),
                    "iat", now.getEpochSecond(), "exp", now.plusSeconds(ACCESS_SECONDS).getEpochSecond()));
            String unsigned = HEADER + "." + ENCODER.encodeToString(claims);
            return unsigned + "." + ENCODER.encodeToString(sign(unsigned));
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("Could not issue access token", ex);
        }
    }

    Optional<Claims> verify(String jwt, Instant now) {
        if (jwt.length() > 2048) {
            return Optional.empty();
        }
        String[] parts = jwt.split("\\.", -1);
        if (parts.length != 3 || !HEADER.equals(parts[0])) {
            return Optional.empty();
        }
        try {
            if (!MessageDigest.isEqual(sign(parts[0] + "." + parts[1]), DECODER.decode(parts[2]))) {
                return Optional.empty();
            }
            JsonNode claims = mapper.readTree(DECODER.decode(parts[1]));
            long expires = claims.path("exp").asLong(0);
            long issued = claims.path("iat").asLong(0);
            if (!ISSUER.equals(claims.path("iss").asText()) || !"nutricare-api".equals(claims.path("aud").asText())
                    || expires <= now.getEpochSecond() || issued > now.getEpochSecond()
                    || expires - issued != ACCESS_SECONDS) {
                return Optional.empty();
            }
            return Optional.of(new Claims(UUID.fromString(claims.path("sub").asText()),
                    UUID.fromString(claims.path("sid").asText())));
        } catch (IOException | IllegalArgumentException ex) {
            return Optional.empty();
        }
    }

    String refreshToken() {
        byte[] value = new byte[32];
        random.nextBytes(value);
        return ENCODER.encodeToString(value);
    }

    String digestRefresh(String value) {
        try {
            return ENCODER.encodeToString(MessageDigest.getInstance("SHA-256")
                    .digest(value.getBytes(StandardCharsets.US_ASCII)));
        } catch (GeneralSecurityException ex) {
            throw new IllegalStateException("SHA-256 unavailable", ex);
        }
    }

    String otp() {
        return String.format(Locale.ROOT, "%06d", random.nextInt(1_000_000));
    }

    String digestOtp(String purpose, UUID id, String code) {
        return purpose + ":" + ENCODER.encodeToString(sign("otp:" + purpose + ":" + id + ":" + code));
    }

    private byte[] sign(String value) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(key);
            return mac.doFinal(value.getBytes(StandardCharsets.UTF_8));
        } catch (GeneralSecurityException ex) {
            throw new IllegalStateException("HmacSHA256 unavailable", ex);
        }
    }

    record Claims(UUID userId, UUID sessionId) {
    }
}
