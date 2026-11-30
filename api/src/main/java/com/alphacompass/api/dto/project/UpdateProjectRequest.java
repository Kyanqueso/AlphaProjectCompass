package com.alphacompass.api.dto.project;

import java.time.LocalDate;
import java.util.Set;

import com.alphacompass.api.entity.Project;

import jakarta.validation.constraints.NotNull;

/** PATCH body: null means leave it, list a field in `clear` to empty it */
public record UpdateProjectRequest(
        @NotNull Integer version,           // the version the client last saw; 409 if it's out of date
        Integer quotationId,            // move to another quotation (its PO must match, or it's cleared)
        Integer poId,
        Project.Category category,
        String description,
        LocalDate poDate,
        Project.WorkStatus workStatus,
        LocalDate startDate,
        LocalDate completionDate,
        Project.ServiceReport serviceReport,
        Project.CocCow cocCow,
        Project.WorkUpdate workUpdate,
        Set<ClearableField> clear
) {
    // Fields that can be emptied via `clear`
    public enum ClearableField {
        poId, description, poDate, workStatus, startDate, completionDate,
        serviceReport, cocCow, workUpdate
    }
}
