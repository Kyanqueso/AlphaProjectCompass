package com.alphacompass.api.event;

import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

import com.alphacompass.api.service.NotificationService;

import lombok.RequiredArgsConstructor;

@Component
@RequiredArgsConstructor
public class NotificationListener {

    private final NotificationService notificationService;

    // Runs inside the caller's transaction, so a failure rolls everything back
    @EventListener
    public void onProjectEvent(ProjectEvent event) {
        notificationService.createForEvent(event);
    }
}
