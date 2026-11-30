package com.alphacompass.api.entity;

import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.List;

import org.hibernate.annotations.CreationTimestamp;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "notifications")
@Getter @Setter
@NoArgsConstructor
public class Notification {

    // The inbox tabs: "Billing" and "Work"
    public enum Group {
        billing, work;

        public List<NotificationType> types() {
            return Arrays.stream(NotificationType.values()).filter(t -> t.group() == this).toList();
        }
    }

    public enum NotificationType {
        submitted(Group.billing),
        approved(Group.billing),
        disapproved(Group.billing),
        invoicing(Group.billing),
        after30days(Group.billing),
        due_soon(Group.work),
        work_updates(Group.work),
        archived(Group.work);

        private final Group group;

        NotificationType(Group group) {
            this.group = group;
        }

        public Group group() {
            return group;
        }
    }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id")
    private User user;                  // who it's for

    // Null once the project is deleted; projectCode keeps the name
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "project_id")
    private Project project;

    private String projectCode;

    // Name of whoever caused it (null = system), copied so it survives user removal
    private String actorName;

    @Enumerated(EnumType.STRING)
    private NotificationType type;

    @Column(columnDefinition = "TEXT")
    private String message;

    private LocalDateTime readAt;
    private LocalDateTime emailedAt;    // null = not emailed yet

    @CreationTimestamp
    @Column(updatable = false)
    private LocalDateTime createdAt;
}
