package com.assetops.ticket;

import jakarta.validation.constraints.*;

public record CreateTicketRequest(
        @NotNull @Positive Long assetId,
        @NotBlank @Size(max = 160) String title,
        @NotBlank @Size(max = 5000) String description,
        @NotNull Priority priority) {}
