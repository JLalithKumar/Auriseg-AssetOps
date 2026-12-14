package com.assetops.category;

public record CategoryView(Long id, String name, String description) {
    static CategoryView from(Category value) {
        return new CategoryView(value.getId(), value.getName(), value.getDescription());
    }
}
