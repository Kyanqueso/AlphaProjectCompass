package com.alphacompass.api.mapper;

import com.alphacompass.api.dto.user.UserResponse;
import com.alphacompass.api.entity.User;

public final class UserMapper {
    private UserMapper() {
        // Private constructor to prevent instantiation
    }

    public static UserResponse toResponse(User u) {
        return new UserResponse(
            u.getId(),
            u.getFullName(),
            u.getEmail(),
            u.getRole(),
            u.getCreatedAt()
        );
    }
}
