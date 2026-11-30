package com.alphacompass.api.entity;

import java.time.LocalDateTime;

import org.hibernate.annotations.UpdateTimestamp;

import com.alphacompass.api.entity.Notification.NotificationType;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.MapsId;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "notification_settings")
@Getter @Setter
@NoArgsConstructor
public class NotificationSettings {

    public enum Frequency { instant, daily }

    @Id
    private String userId;              // same value as users.id (shared primary key)

    @OneToOne(fetch = FetchType.LAZY)
    @MapsId
    @JoinColumn(name = "user_id")
    private User user;

    // Field initializers = the schema's defaults
    private boolean emailEnabled = true;     // master switch for email

    @Enumerated(EnumType.STRING)
    private Frequency frequency = Frequency.instant;

    private boolean onSubmitted = true;
    private boolean onApproved = true;
    private boolean onDisapproved = true;
    private boolean onInvoicing = false;
    private boolean onDueSoon = true;
    private boolean onWorkUpdates = false;
    private boolean onArchived = false;

    @UpdateTimestamp
    private LocalDateTime updatedAt;

    public NotificationSettings(User user) {
        this.user = user;
    }

    /** Does this user want notifications of the given type? */
    public boolean wants(NotificationType type) {
        return switch (type) {
            case submitted -> onSubmitted;
            case approved -> onApproved;
            case disapproved -> onDisapproved;
            case invoicing -> onInvoicing;
            case due_soon -> onDueSoon;
            case work_updates -> onWorkUpdates;
            case archived -> onArchived;
            case after30days -> true;   // no setting column for this yet, so always on (overdue money matters)
        };
    }
}
