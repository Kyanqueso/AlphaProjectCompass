package com.alphacompass.api.dto.project;

import java.math.BigDecimal;
import java.time.LocalDate;

import com.alphacompass.api.entity.Project;

import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

// No projectCode (generated) or statusToClient (set by submissions and billing)
public record CreateProjectRequest(
        @NotNull Integer quotationId,
        Integer poId,                       // optional: blank PO allowed
        @NotNull Project.Category category,
        String description,
        LocalDate poDate,
        @PositiveOrZero @Digits(integer = 13, fraction = 2) BigDecimal contractAmount,
        Project.WorkStatus workStatus,
        LocalDate startDate,
        LocalDate completionDate,
        Project.ServiceReport serviceReport,
        Project.CocCow cocCow,
        Project.WorkUpdate workUpdate
) {}
