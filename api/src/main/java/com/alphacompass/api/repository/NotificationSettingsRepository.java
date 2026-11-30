package com.alphacompass.api.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.alphacompass.api.entity.NotificationSettings;

// The id is the user's id, so findById(userId) already gets a user's settings.
public interface NotificationSettingsRepository extends JpaRepository<NotificationSettings, String> {
}
