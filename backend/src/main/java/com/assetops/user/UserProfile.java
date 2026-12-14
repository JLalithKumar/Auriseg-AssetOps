package com.assetops.user;

public record UserProfile(Long id, String name, String email, Role role) {
    public static UserProfile from(User user) {
        return new UserProfile(user.getId(), user.getName(), user.getEmail(), user.getRole());
    }
}
