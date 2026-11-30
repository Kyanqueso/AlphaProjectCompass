package com.alphacompass.api.dto.invite;

import java.time.LocalDateTime;

import com.alphacompass.api.entity.User;

// What the public "Set up your account" page (/invite/:token) needs to show
public record InviteLookupResponse(
        String email,
        String fullName,
        User.Role role,
        String invitedByName,
        LocalDateTime expiresAt,
        Status status                       // expired / accepted → frontend goes to /invite/expired
) {
    public enum Status { pending, expired, accepted }
}
