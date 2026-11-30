package com.alphacompass.api.mapper;

import com.alphacompass.api.dto.invite.InviteResponse;
import com.alphacompass.api.entity.Invite;
import com.alphacompass.api.entity.User;

public final class InviteMapper {
    private InviteMapper() {
        // Private constructor to prevent instantiation
    }

    public static InviteResponse toResponse(Invite i) {
        User invitedBy = i.getInvitedBy();

        return new InviteResponse(
            i.getId(),
            i.getEmail(),
            i.getFullName(),
            i.getRole(),
            invitedBy == null ? null : invitedBy.getId(),
            invitedBy == null ? null : invitedBy.getFullName(),
            i.getExpiresAt(),
            i.getAcceptedAt()
        );
    }
}
