package com.alphacompass.api.dto.project;

import com.alphacompass.api.entity.Project;

// The Projects page's search + filter popover. Every field is optional (null = no filter).
public record ProjectFilter(
        String q,
        Project.Category category,
        Project.WorkStatus workStatus,
        Project.StatusToClient clientStatus
) {
    public static ProjectFilter none() {
        return new ProjectFilter(null, null, null, null);
    }
}
