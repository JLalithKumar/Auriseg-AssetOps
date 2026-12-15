package com.assetops.user;

import com.assetops.common.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.security.Principal;
import org.springframework.data.domain.PageRequest;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/admin/users")
class UserAdminController {
    private final UserAdminService service;

    UserAdminController(UserAdminService service) { this.service = service; }

    record Change(@NotNull Role role) {}

    @GetMapping
    ApiResponse<PageData<UserProfile>> list(
            @RequestParam(defaultValue = "") @Size(max = 254) String q,
            @RequestParam(required = false) Role role,
            @RequestParam(defaultValue = "0") @Min(0) @Max(1000000) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        return new ApiResponse<>(service.list(q.strip(), role, PageRequest.of(page, size)));
    }

    @PatchMapping("/{id}/role")
    ApiResponse<UserProfile> change(Principal actor, @PathVariable @Positive Long id,
                                    @Valid @RequestBody Change change) {
        return new ApiResponse<>(service.change(actor.getName(), id, change.role()));
    }
}
