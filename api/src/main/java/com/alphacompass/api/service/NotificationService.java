package com.alphacompass.api.service;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.alphacompass.api.dto.notification.NotificationResponse;
import com.alphacompass.api.dto.notification.NotificationSettingsResponse;
import com.alphacompass.api.dto.notification.UnreadCountResponse;
import com.alphacompass.api.dto.notification.UpdateNotificationSettingsRequest;
import com.alphacompass.api.entity.Notification;
import com.alphacompass.api.entity.NotificationSettings;
import com.alphacompass.api.entity.Project;
import com.alphacompass.api.entity.User;
import com.alphacompass.api.event.ProjectEvent;
import com.alphacompass.api.exception.ResourceNotFoundException;
import com.alphacompass.api.mapper.NotificationMapper;
import com.alphacompass.api.repository.NotificationRepository;
import com.alphacompass.api.repository.NotificationSettingsRepository;
import com.alphacompass.api.repository.ProjectRepository;
import com.alphacompass.api.repository.UserRepository;
import com.alphacompass.api.security.CurrentUser;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final NotificationSettingsRepository settingsRepository;
    private final UserRepository userRepository;
    private final ProjectRepository projectRepository;
    private final CurrentUser currentUser;

    // ---------- Inbox (always the signed-in user's own notifications) ----------

    // group = the Billing / Work tab (null = all types)
    public Page<NotificationResponse> list(boolean unreadOnly, Notification.Group group, Pageable pageable) {
        String userId = currentUser.id();
        Page<Notification> page;
        if (group == null) {
            page = unreadOnly
                    ? notificationRepository.findByUserIdAndReadAtIsNull(userId, pageable)
                    : notificationRepository.findByUserId(userId, pageable);
        } else {
            page = unreadOnly
                    ? notificationRepository.findByUserIdAndReadAtIsNullAndTypeIn(userId, group.types(), pageable)
                    : notificationRepository.findByUserIdAndTypeIn(userId, group.types(), pageable);
        }
        return page.map(NotificationMapper::toResponse);
    }

    public UnreadCountResponse unreadCount() {
        return new UnreadCountResponse(notificationRepository.countByUserIdAndReadAtIsNull(currentUser.id()));
    }

    @Transactional
    public NotificationResponse markRead(Integer id) {
        Notification n = notificationRepository.findByIdAndUserId(id, currentUser.id())
                .orElseThrow(() -> new ResourceNotFoundException("Notification", id));
        if (n.getReadAt() == null) {
            n.setReadAt(LocalDateTime.now());
        }
        return NotificationMapper.toResponse(n);
    }

    @Transactional
    public void markAllRead() {
        LocalDateTime now = LocalDateTime.now();
        notificationRepository.findByUserIdAndReadAtIsNull(currentUser.id(), Pageable.unpaged())
                .forEach(n -> n.setReadAt(now));
    }

    // ---------- Settings ----------

    @Transactional
    public NotificationSettingsResponse getSettings() {
        return NotificationMapper.toResponse(getOrCreateSettings(currentUser.user()));
    }

    @Transactional
    public NotificationSettingsResponse updateSettings(UpdateNotificationSettingsRequest req) {
        NotificationSettings s = getOrCreateSettings(currentUser.user());
        s.setEmailEnabled(req.emailEnabled());
        s.setFrequency(req.frequency());
        s.setOnSubmitted(req.onSubmitted());
        s.setOnApproved(req.onApproved());
        s.setOnDisapproved(req.onDisapproved());
        s.setOnInvoicing(req.onInvoicing());
        s.setOnDueSoon(req.onDueSoon());
        s.setOnWorkUpdates(req.onWorkUpdates());
        s.setOnArchived(req.onArchived());
        // flush now so @UpdateTimestamp fills updatedAt before we build the response
        return NotificationMapper.toResponse(settingsRepository.saveAndFlush(s));
    }

    // ---------- Creating notifications (called by NotificationListener) ----------

    // Notify every active user except whoever caused it
    @Transactional
    public void createForEvent(ProjectEvent event) {
        Project project = projectRepository.findById(event.projectId())
                .orElseThrow(() -> new ResourceNotFoundException("Project", event.projectId()));

        String actorName = event.actorUserId() == null ? null
                : userRepository.findById(event.actorUserId()).map(User::getFullName).orElse(null);

        List<Notification> toSave = new ArrayList<>();
        for (User user : userRepository.findByRemovedAtIsNull()) {
            if (user.getId().equals(event.actorUserId())) {
                continue;
            }

            Notification n = new Notification();
            n.setUser(user);
            n.setProject(project);
            n.setProjectCode(project.getProjectCode());
            n.setActorName(actorName);
            n.setType(event.type());
            n.setMessage(event.message());
            toSave.add(n);
        }
        notificationRepository.saveAll(toSave);
        // TODO: email sending (emailed_at) - needs an email provider + a scheduled trigger on Lambda
    }

    private NotificationSettings getOrCreateSettings(User user) {
        return settingsRepository.findById(user.getId())
                .orElseGet(() -> settingsRepository.save(new NotificationSettings(user)));
    }
}
