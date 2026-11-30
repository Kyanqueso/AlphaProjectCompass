package com.alphacompass.api.dto.billing;

import java.time.LocalDate;
import java.time.LocalDateTime;

import com.alphacompass.api.entity.Project;

public record BillingRecordResponse(
        Integer id,
        Integer projectId,
        String projectCode,
        String projectDescription,
        String invoiceNo,
        LocalDate invoiceDate,
        LocalDate collectedDate,
        Project.BillingStatus status,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {}
