package com.alphacompass.api.controller;

import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.alphacompass.api.dto.notification.NotificationResponse;
import com.alphacompass.api.dto.notification.NotificationSettingsResponse;
import com.alphacompass.api.dto.notification.UnreadCountResponse;
import com.alphacompass.api.dto.notification.UpdateNotificationSettingsRequest;
import com.alphacompass.api.entity.Notification;
import com.alphacompass.api.service.NotificationService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

// Everything here is scoped to the signed-in user
@RestController
@RequestMapping("/api/v1/notifications")
@RequiredArgsConstructor
@Tag(name = "Notifications")
public class NotificationController {

    private final NotificationService notificationService;

    @GetMapping
    @Operation(summary = "My notifications (newest first). group=billing|work for those tabs.")
    public Page<NotificationResponse> list(
            @RequestParam(defaultValue = "false") boolean unreadOnly,
            @RequestParam(required = false) Notification.Group group,
            @ParameterObject @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {
        return notificationService.list(unreadOnly, group, pageable);
    }

    @GetMapping("/unread-count")
    @Operation(summary = "My unread count (for the badge)")
    public UnreadCountResponse unreadCount() {
        return notificationService.unreadCount();
    }

    @PatchMapping("/{id}/read")
    @Operation(summary = "Mark one notification as read")
    public NotificationResponse markRead(@PathVariable Integer id) {
        return notificationService.markRead(id);
    }

    @PostMapping("/read-all")
    @Operation(summary = "Mark all my notifications as read")
    public ResponseEntity<Void> markAllRead() {
        notificationService.markAllRead();
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/settings")
    @Operation(summary = "My notification settings")
    public NotificationSettingsResponse getSettings() {
        return notificationService.getSettings();
    }

    @PutMapping("/settings")
    @Operation(summary = "Replace my notification settings (send every field)")
    public NotificationSettingsResponse updateSettings(@Valid @RequestBody UpdateNotificationSettingsRequest req) {
        return notificationService.updateSettings(req);
    }
}
