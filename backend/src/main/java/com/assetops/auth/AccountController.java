package com.assetops.auth;

import com.assetops.common.ApiResponse;
import com.assetops.user.UserProfile;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.security.Principal;
import org.springframework.http.HttpStatus;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
class AccountController {
    private final AccountService accounts;

    AccountController(AccountService accounts) {
        this.accounts = accounts;
    }

    record Token(String headerName, String token) {}
    record ProfileUpdate(@NotBlank @Size(max = 120) String name) {}

    @GetMapping("/auth/csrf")
    ApiResponse<Token> csrf(CsrfToken csrf) {
        return new ApiResponse<>(new Token(csrf.getHeaderName(), csrf.getToken()));
    }

    @PostMapping("/auth/register")
    @ResponseStatus(HttpStatus.CREATED)
    ApiResponse<UserProfile> register(@Valid @RequestBody RegisterRequest request) {
        return new ApiResponse<>(accounts.register(request));
    }

    @GetMapping("/auth/me")
    ApiResponse<UserProfile> me(Principal principal) {
        return new ApiResponse<>(accounts.profile(principal.getName()));
    }

    @PatchMapping("/users/profile")
    ApiResponse<UserProfile> rename(Principal principal, @Valid @RequestBody ProfileUpdate update) {
        return new ApiResponse<>(accounts.rename(principal.getName(), update.name()));
    }
}
