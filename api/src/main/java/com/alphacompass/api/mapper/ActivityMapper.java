package com.alphacompass.api.mapper;

import com.alphacompass.api.dto.activity.ActivityResponse;
import com.alphacompass.api.entity.Activity;
import com.alphacompass.api.entity.User;

public final class ActivityMapper {
    private ActivityMapper() {
        // Private constructor to prevent instantiation
    }

    public static ActivityResponse toResponse(Activity a) {
        User user = a.getUser();    // nullable: system changes have no user

        return new ActivityResponse(
            a.getId(),
            a.getProject().getId(),
            user == null ? null : user.getId(),
            user == null ? null : user.getFullName(),
            a.getField(),
            a.getOldValue(),
            a.getNewValue(),
            a.getCreatedAt()
        );
    }
}
