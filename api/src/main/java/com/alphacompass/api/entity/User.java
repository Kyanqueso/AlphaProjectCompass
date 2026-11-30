package com.alphacompass.api.entity;

import java.time.LocalDateTime;

import org.hibernate.annotations.CreationTimestamp;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "users")
@Getter @Setter
@NoArgsConstructor
public class User {

    // lowercase to match the values stored in the database
    public enum Role { admin, viewer }

    @Id
    private String id;                  // Neon Auth user id (not generated here)

    private String fullName;

    // Not unique in the DB since removed users keep their row; services check active users
    @Column(nullable = false)
    private String email;

    @Enumerated(EnumType.STRING)
    private Role role;

    @CreationTimestamp
    @Column(updatable = false)
    private LocalDateTime createdAt;

    private LocalDateTime removedAt;    // null = active (soft delete)

    public boolean isRemoved() {
        return removedAt != null;
    }
}
