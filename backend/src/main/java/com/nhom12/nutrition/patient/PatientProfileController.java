package com.nhom12.nutrition.patient;

import com.nhom12.nutrition.auth.CurrentUser;
import com.nhom12.nutrition.shared.error.BusinessException;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/patients/me")
@PreAuthorize("hasRole('PATIENT')")
public class PatientProfileController {

    private final PatientProfileService service;

    public PatientProfileController(PatientProfileService service) {
        this.service = service;
    }

    @GetMapping
    public PatientProfileDtos.ProfileResponse getMyProfile(@AuthenticationPrincipal CurrentUser user) {
        return service.getMyProfile(requirePatientId(user));
    }

    @PutMapping
    public PatientProfileDtos.ProfileResponse updateMyProfile(
            @AuthenticationPrincipal CurrentUser user,
            @Valid @RequestBody PatientProfileDtos.UpdateProfileRequest request
    ) {
        return service.updateMyProfile(requirePatientId(user), request);
    }

    @GetMapping("/onboarding")
    public PatientProfileDtos.OnboardingResponse getMyOnboarding(@AuthenticationPrincipal CurrentUser user) {
        return service.getMyOnboarding(requirePatientId(user));
    }

    @PutMapping("/onboarding")
    public PatientProfileDtos.OnboardingResponse saveMyOnboarding(
            @AuthenticationPrincipal CurrentUser user,
            @Valid @RequestBody PatientProfileDtos.SaveOnboardingRequest request
    ) {
        return service.saveMyOnboarding(requirePatientId(user), request);
    }

    private static UUID requirePatientId(CurrentUser user) {
        if (user == null) {
            throw new BusinessException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Yêu cầu đăng nhập hợp lệ.");
        }
        if (user.patientId() == null) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Chỉ tài khoản bệnh nhân mới có thể truy cập hồ sơ này.");
        }
        return user.patientId();
    }
}
