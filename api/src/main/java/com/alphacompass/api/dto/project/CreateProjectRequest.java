package com.alphacompass.api.dto.project;

import java.time.LocalDate;

import com.alphacompass.api.entity.Project;

import jakarta.validation.constraints.NotNull;

// No projectCode (generated) or statusToClient (set by submissions and billing)
public record CreateProjectRequest(
        @NotNull Integer quotationId,
        Integer poId,                       // optional: blank PO allowed
        @NotNull Project.Category category,
        String description,
        LocalDate poDate,
        Project.WorkStatus workStatus,
        LocalDate startDate,
        LocalDate completionDate,
        Project.ServiceReport serviceReport,
        Project.CocCow cocCow,
        Project.WorkUpdate workUpdate
) {}
