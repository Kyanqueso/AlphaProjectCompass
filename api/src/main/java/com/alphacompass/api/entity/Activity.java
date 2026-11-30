package com.alphacompass.api.entity;

import java.time.LocalDateTime;

import org.hibernate.annotations.CreationTimestamp;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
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

/** Audit log: one row per changed field. Written by services, never by clients. */
@Entity
@Table(name = "activity")
@Getter @Setter
@NoArgsConstructor
public class Activity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "project_id")
    private Project project;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id")
    private User user;

    private String field;
    private String oldValue;
    private String newValue;

    @CreationTimestamp
    @Column(updatable = false)
    private LocalDateTime createdAt;

    public Activity(Project project, User user, String field, String oldValue, String newValue) {
        this.project = project;
        this.user = user;
        this.field = field;
        this.oldValue = oldValue;
        this.newValue = newValue;
    }
}
