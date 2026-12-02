package com.nhom12.nutrition.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.UUID;

public final class AuthDtos {

    private static final String CODE = "[0-9]{6}";

    private AuthDtos() {
    }

    public record Register(@NotBlank @Size(max = 120) String fullName,
                           @NotBlank @Email @Size(max = 254) String email,
                           @NotBlank @Pattern(regexp = "\\+[1-9][0-9]{7,14}") String phone,
                           @NotBlank @Size(min = 8, max = 72) String password) {
    }

    public record Login(@NotBlank @Email @Size(max = 254) String email,
                        @NotBlank @Size(max = 72) String password) {
    }

    public record EmailAddress(@NotBlank @Email @Size(max = 254) String email) {
    }

    public record VerifyEmail(@NotBlank @Email @Size(max = 254) String email,
                              @NotBlank @Pattern(regexp = CODE) String code) {
    }

    public record VerifyPhone(@Pattern(regexp = CODE) String code) {
    }

    public record ChangePassword(@NotBlank @Size(max = 72) String currentPassword,
                                 @NotBlank @Size(min = 8, max = 72) String newPassword) {
    }

    public record ForgotPassword(@NotBlank @Email @Size(max = 254) String email,
                                 @Pattern(regexp = CODE) String code,
                                 @Size(min = 8, max = 72) String newPassword) {
    }

    public record User(UUID userId, Role role, UUID patientId, UUID clinicianId, String fullName,
                       String email, boolean phoneVerified, String portalAccess) {
    }

    public record Session(String accessToken, long expiresIn, User user) {
    }
}
