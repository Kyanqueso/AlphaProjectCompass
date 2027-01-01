package com.alphacompass.api.entity;

import java.math.BigDecimal;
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
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "projects")
@Getter @Setter
@NoArgsConstructor
public class Project {

    // lowercase snake_case: this exact text is what gets stored in the database
    public enum WorkStatus { completed, ongoing, scheduled, na, pending, unknown }
    public enum Category { maintenance, installation_project, audit, manpower, testing_pqa, deliverables, others }
    public enum ServiceReport { completed_sent_to_viber, sent_for_billing, handed_on_site, na }
    public enum CocCow { submitted_online, handed_on_site, na }
    public enum WorkUpdate {
        ok_for_billing("OK for billing"), cancelled("Cancelled"), pending("Pending");

        private final String label;     // for notification text; the database stores name()

        WorkUpdate(String label) {
            this.label = label;
        }

        public String label() {
            return label;
        }
    }
    public enum StatusToClient { submitted, invoicing, approved, disapproved, back_to_work_update }
    public enum BillingStatus { ongoing, invoicing, collection_done }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @Column(nullable = false, unique = true)
    private String projectCode;                 // PRJ-2026-0148

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "quotation_id")
    private Quotation quotation;

    @ManyToOne(fetch = FetchType.LAZY)          // nullable: blank PO allowed
    @JoinColumn(name = "po_id")
    private PurchaseOrder purchaseOrder;

    @Enumerated(EnumType.STRING)
    private Category category;

    @Column(columnDefinition = "TEXT")
    private String description;

    private LocalDate poDate;

    @Column(precision = 15, scale = 2)
    private BigDecimal contractAmount;          // optional

    @Enumerated(EnumType.STRING)
    private WorkStatus workStatus;

    private LocalDate startDate;
    private LocalDate completionDate;

    @Enumerated(EnumType.STRING)
    private ServiceReport serviceReport;

    @Enumerated(EnumType.STRING)
    private CocCow cocCow;

    @Enumerated(EnumType.STRING)
    private WorkUpdate workUpdate;

    @Enumerated(EnumType.STRING)
    private StatusToClient statusToClient;

    // Copy of the billing record's status so lists don't need to load billing
    @Enumerated(EnumType.STRING)
    private BillingStatus billingStatus = BillingStatus.ongoing;

    // Last status change, used by the dashboard's Worth a look list
    private LocalDateTime statusUpdatedAt;

    private LocalDateTime archivedAt;           // null = active (soft delete)

    // Optimistic locking: a stale save fails with 409
    @Version
    private Integer version;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by")
    private User createdBy;

    @CreationTimestamp
    @Column(updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    private LocalDateTime updatedAt;

    public boolean isArchived() {
        return archivedAt != null;
    }
}
