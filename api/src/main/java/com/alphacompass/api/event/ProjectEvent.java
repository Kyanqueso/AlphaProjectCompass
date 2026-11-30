package com.alphacompass.api.event;

import com.alphacompass.api.entity.Notification;


// Published by services when something notification-worthy happens to a project.

public record ProjectEvent(
        Integer projectId,
        Notification.NotificationType type,
        String message,
        String actorUserId      // who did it (they don't get notified about their own action)
) {}
