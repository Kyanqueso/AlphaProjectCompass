package com.alphacompass.api.dto.invite;

import com.alphacompass.api.entity.User;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

// invited_by and expires_at are set by the server
public record CreateInviteRequest(
        @NotBlank @Email String email,
        @NotBlank String fullName,
        @NotNull User.Role role
) {}
