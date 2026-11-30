package com.alphacompass.api.dto.notification;

import java.time.LocalDateTime;

import com.alphacompass.api.entity.Notification;

public record NotificationResponse(
        Integer id,
        Integer projectId,
        String projectCode,
        String actorName,           // who caused it; null = the system
        Notification.NotificationType type,
        String message,
        LocalDateTime readAt,
        LocalDateTime createdAt
) {}
