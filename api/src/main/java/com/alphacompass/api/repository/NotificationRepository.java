package com.alphacompass.api.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.alphacompass.api.entity.Notification;
import com.alphacompass.api.entity.Notification.NotificationType;

public interface NotificationRepository extends JpaRepository<Notification, Integer> {

    // A user's inbox
    Page<Notification> findByUserId(String userId, Pageable pageable);

    // Unread only
    Page<Notification> findByUserIdAndReadAtIsNull(String userId, Pageable pageable);

    // Billing / Work tabs (a set of types)
    Page<Notification> findByUserIdAndTypeIn(String userId, List<NotificationType> types, Pageable pageable);

    Page<Notification> findByUserIdAndReadAtIsNullAndTypeIn(String userId, List<NotificationType> types, Pageable pageable);

    // Badge count
    long countByUserIdAndReadAtIsNull(String userId);

    // Get one notification only if it belongs to this user
    Optional<Notification> findByIdAndUserId(Integer id, String userId);

    // Before a project is deleted permanently: keep its notifications, but unlink them
    @Modifying
    @Query("update Notification n set n.project = null where n.project.id = :projectId")
    void detachProject(@Param("projectId") Integer projectId);
}
