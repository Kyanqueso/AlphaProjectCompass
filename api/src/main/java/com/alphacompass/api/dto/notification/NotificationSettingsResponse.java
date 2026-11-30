package com.alphacompass.api.dto.notification;

import java.time.LocalDateTime;

import com.alphacompass.api.entity.NotificationSettings;

public record NotificationSettingsResponse(
        boolean emailEnabled,
        NotificationSettings.Frequency frequency,
        boolean onSubmitted,
        boolean onApproved,
        boolean onDisapproved,
        boolean onInvoicing,
        boolean onDueSoon,
        boolean onWorkUpdates,
        boolean onArchived,
        LocalDateTime updatedAt
) {}
