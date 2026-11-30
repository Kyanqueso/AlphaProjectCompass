package com.alphacompass.api.dto.invite;

import java.time.LocalDateTime;

import com.alphacompass.api.entity.User;

public record InviteResponse(
        Integer id,
        String email,
        String fullName,
        User.Role role,
        String invitedById,
        String invitedByName,
        LocalDateTime expiresAt,
        LocalDateTime acceptedAt
) {}
