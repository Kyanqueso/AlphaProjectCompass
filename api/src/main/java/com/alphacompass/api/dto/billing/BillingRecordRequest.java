package com.alphacompass.api.dto.billing;

import java.time.LocalDate;

import com.alphacompass.api.entity.Project;

import jakarta.validation.constraints.NotNull;

// Used for create (POST) and update (PUT); a null invoice # or date clears it
public record BillingRecordRequest(
        Integer projectId,
        String invoiceNo,
        LocalDate invoiceDate,
        LocalDate collectedDate,
        @NotNull Project.BillingStatus status
) {}
