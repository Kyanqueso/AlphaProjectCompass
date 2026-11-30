package com.alphacompass.api.dto.user;

import java.time.LocalDateTime;

import com.alphacompass.api.entity.User;

public record UserResponse(
        String id,
        String fullName,
        String email,
        User.Role role,
        LocalDateTime createdAt
) {}
