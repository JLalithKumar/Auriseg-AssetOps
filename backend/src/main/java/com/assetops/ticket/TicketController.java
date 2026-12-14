package com.assetops.ticket;

import com.assetops.common.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.security.Principal;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
class TicketController {
    private final TicketService service;

    TicketController(TicketService service) { this.service = service; }

    record Assign(@NotNull @Positive Long technicianId, @NotNull @PositiveOrZero Long version) {}
    record Change(@NotNull TicketStatus status, @Size(max = 5000) String notes,
                  @NotNull @PositiveOrZero Long version) {}
    record Note(@NotBlank @Size(max = 5000) String notes, @NotNull @PositiveOrZero Long version) {}

    @GetMapping("/users/technicians")
    ApiResponse<PageData<TicketDetails.Person>> technicians(Principal user,
            @RequestParam(defaultValue = "") @Size(max = 120) String q,
            @RequestParam(defaultValue = "0") @Min(0) @Max(1000000) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        return new ApiResponse<>(service.technicians(user.getName(), q, PageRequest.of(page, size)));
    }

    @GetMapping("/tickets")
    ApiResponse<PageData<TicketDetails.Row>> list(Principal user,
            @RequestParam(defaultValue = "") @Size(max = 160) String q,
            @RequestParam(required = false) TicketStatus status,
            @RequestParam(required = false) Priority priority,
            @RequestParam(defaultValue = "0") @Min(0) @Max(1000000) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        return new ApiResponse<>(service.list(user.getName(), q, status, priority, PageRequest.of(page, size)));
    }

    @PostMapping("/tickets")
    @ResponseStatus(HttpStatus.CREATED)
    ApiResponse<TicketDetails> create(Principal user, @Valid @RequestBody CreateTicketRequest input) {
        return new ApiResponse<>(service.create(user.getName(), input));
    }

    @GetMapping("/tickets/{id}")
    ApiResponse<TicketDetails> details(Principal user, @PathVariable Long id) {
        return new ApiResponse<>(service.details(user.getName(), id));
    }

    @PostMapping("/tickets/{id}/assign")
    ApiResponse<TicketDetails> assign(Principal user, @PathVariable Long id, @Valid @RequestBody Assign input) {
        return new ApiResponse<>(service.assign(user.getName(), id, input.version(), input.technicianId()));
    }

    @PatchMapping("/tickets/{id}/status")
    ApiResponse<TicketDetails> change(Principal user, @PathVariable Long id, @Valid @RequestBody Change input) {
        return new ApiResponse<>(service.update(user.getName(), id, input.version(), input.status(), input.notes()));
    }

    @PostMapping("/tickets/{id}/notes")
    ApiResponse<TicketDetails> note(Principal user, @PathVariable Long id, @Valid @RequestBody Note input) {
        return new ApiResponse<>(service.update(user.getName(), id, input.version(), null, input.notes()));
    }
}
