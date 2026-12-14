package com.assetops.category;

import jakarta.validation.constraints.*;

public record CategoryInput(
        @NotBlank @Size(max = 80) String name,
        @Size(max = 500) String description) {}
