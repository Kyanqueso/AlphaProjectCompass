package com.alphacompass.api.mapper;

import com.alphacompass.api.dto.notification.NotificationResponse;
import com.alphacompass.api.dto.notification.NotificationSettingsResponse;
import com.alphacompass.api.entity.Notification;
import com.alphacompass.api.entity.NotificationSettings;
import com.alphacompass.api.entity.Project;

// Covers both notifications and notification settings (same feature)
public final class NotificationMapper {
    private NotificationMapper() {
        // Private constructor to prevent instantiation
    }

    public static NotificationResponse toResponse(Notification n) {
        Project project = n.getProject();

        return new NotificationResponse(
            n.getId(),
            project == null ? null : project.getId(),
            n.getProjectCode(),     // kept even after the project is deleted
            n.getActorName(),
            n.getType(),
            n.getMessage(),
            n.getReadAt(),
            n.getCreatedAt()
        );
    }

    public static NotificationSettingsResponse toResponse(NotificationSettings s) {
        return new NotificationSettingsResponse(
            s.isEmailEnabled(),
            s.getFrequency(),
            s.isOnSubmitted(),
            s.isOnApproved(),
            s.isOnDisapproved(),
            s.isOnInvoicing(),
            s.isOnDueSoon(),
            s.isOnWorkUpdates(),
            s.isOnArchived(),
            s.getUpdatedAt()
        );
    }
}
