package com.alphacompass.api.dto.project;

// Another project sharing this project's quotation (or, more specifically, its PO)
public record ProjectReferenceResponse(
        Integer id,
        String projectCode,
        String description,
        SharedBy sharedBy,
        boolean archived
) {
    public enum SharedBy { quotation, po }
}
