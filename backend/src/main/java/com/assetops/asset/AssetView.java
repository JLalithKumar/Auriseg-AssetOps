package com.assetops.asset;

public record AssetView(Long id, String name, String serialNumber, String location,
                        AssetStatus status, Long categoryId, String categoryName) {
    static AssetView from(Asset value) {
        return new AssetView(value.getId(), value.getName(), value.getSerialNumber(), value.getLocation(),
                value.getStatus(), value.getCategory().getId(), value.getCategory().getName());
    }
}
