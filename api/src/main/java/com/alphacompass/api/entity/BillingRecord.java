package com.alphacompass.api.entity;

import java.time.LocalDate;
import java.time.LocalDateTime;

import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** A project's billing record (one per project): invoice # and date, plus collected date */
@Entity
@Table(name = "billing_records")
@Getter @Setter
@NoArgsConstructor
public class BillingRecord {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "project_id", unique = true)     // one record per project
    private Project project;

    @Column(unique = true)              // nullable: blank until invoiced (unique still allows many NULLs)
    private String invoiceNo;

    private LocalDate invoiceDate;
    private LocalDate collectedDate;    // null until collected

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Project.BillingStatus status;

    // Set when the 30-day overdue notification goes out; reset when the invoice changes
    private LocalDateTime overdueNotifiedAt;

    @CreationTimestamp
    @Column(updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    private LocalDateTime updatedAt;
}
