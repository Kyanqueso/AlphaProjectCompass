package com.alphacompass.api.dto.user;

import com.alphacompass.api.entity.User;

import jakarta.validation.constraints.NotNull;

public record UpdateUserRoleRequest(
        @NotNull User.Role role
) {}
