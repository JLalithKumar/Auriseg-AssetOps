package com.assetops.asset;

import com.assetops.common.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/assets")
class AssetController {
    private final AssetService service;

    AssetController(AssetService service) {
        this.service = service;
    }

    @GetMapping
    ApiResponse<PageData<AssetView>> list(
            @RequestParam(defaultValue = "") @Size(max = 150) String q,
            @RequestParam(required = false) @Positive Long categoryId,
            @RequestParam(required = false) AssetStatus status,
            @RequestParam(defaultValue = "0") @Min(0) @Max(1000000) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        return new ApiResponse<>(service.list(q, categoryId, status, PageRequest.of(page, size)));
    }

    @GetMapping("/{id}")
    ApiResponse<AssetView> get(@PathVariable Long id) {
        return new ApiResponse<>(service.get(id));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    ApiResponse<AssetView> create(@Valid @RequestBody AssetInput input) {
        return new ApiResponse<>(service.create(input));
    }

    @PutMapping("/{id}")
    ApiResponse<AssetView> replace(@PathVariable Long id, @Valid @RequestBody AssetInput input) {
        return new ApiResponse<>(service.replace(id, input));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@PathVariable Long id) {
        service.delete(id);
    }
}
