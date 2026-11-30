package com.alphacompass.api.dto.notification;

import com.alphacompass.api.entity.NotificationSettings;

import jakarta.validation.constraints.NotNull;

// Full settings form on PUT; Boolean so a missing field fails @NotNull
public record UpdateNotificationSettingsRequest(
        @NotNull Boolean emailEnabled,
        @NotNull NotificationSettings.Frequency frequency,
        @NotNull Boolean onSubmitted,
        @NotNull Boolean onApproved,
        @NotNull Boolean onDisapproved,
        @NotNull Boolean onInvoicing,
        @NotNull Boolean onDueSoon,
        @NotNull Boolean onWorkUpdates,
        @NotNull Boolean onArchived
) {}
