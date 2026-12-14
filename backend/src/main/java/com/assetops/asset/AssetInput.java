package com.assetops.asset;

import jakarta.validation.constraints.*;

public record AssetInput(
        @NotNull @Positive Long categoryId,
        @NotBlank @Size(max = 150) String name,
        @NotBlank @Size(max = 100) String serialNumber,
        @NotNull AssetStatus status,
        @NotBlank @Size(max = 150) String location) {}
