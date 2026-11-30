package com.alphacompass.api.dto.user;

import com.alphacompass.api.entity.User;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

// id = the Neon Auth user id
public record CreateUserRequest(
        @NotBlank String id,
        @NotBlank String fullName,
        @NotBlank @Email String email,
        @NotNull User.Role role
) {}
