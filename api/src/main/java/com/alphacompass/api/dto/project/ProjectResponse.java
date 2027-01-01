package com.alphacompass.api.dto.project;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

import com.alphacompass.api.entity.Project;

// Relations are flattened (quotationNo, poNo, createdByName) so the frontend gets plain values
public record ProjectResponse(
        Integer id,
        String projectCode,
        Integer quotationId,
        String quotationNo,
        Integer poId,
        String poNo,
        Project.Category category,
        String description,
        LocalDate poDate,
        BigDecimal contractAmount,
        Project.WorkStatus workStatus,
        LocalDate startDate,
        LocalDate completionDate,
        Project.ServiceReport serviceReport,
        Project.CocCow cocCow,
        Project.WorkUpdate workUpdate,
        Project.StatusToClient statusToClient,
        Project.BillingStatus billingStatus,
        LocalDateTime archivedAt,
        String createdById,
        String createdByName,
        LocalDateTime createdAt,
        LocalDateTime updatedAt,
        Integer version,                // send this back on PATCH
        int rejectedCount,              // disapproved submission rounds
        String sharesPoWith             // another project on the same PO, or null
) {}
