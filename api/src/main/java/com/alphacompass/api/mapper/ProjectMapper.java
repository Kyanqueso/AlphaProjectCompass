package com.alphacompass.api.mapper;

import com.alphacompass.api.dto.project.ProjectResponse;
import com.alphacompass.api.entity.Project;
import com.alphacompass.api.entity.PurchaseOrder;
import com.alphacompass.api.entity.User;

public final class ProjectMapper {
    private ProjectMapper() {
        // Private constructor to prevent instantiation
    }

    public static ProjectResponse toResponse(Project p, int rejectedCount, String sharesPoWith) {
        PurchaseOrder po = p.getPurchaseOrder();    // nullable: blank PO allowed
        User createdBy = p.getCreatedBy();          // nullable until auth is wired up

        return new ProjectResponse(
            p.getId(),
            p.getProjectCode(),
            p.getQuotation().getId(),
            p.getQuotation().getQuotationNo(),
            po == null ? null : po.getId(),
            po == null ? null : po.getPoNo(),
            p.getCategory(),
            p.getDescription(),
            p.getPoDate(),
            p.getContractAmount(),
            p.getWorkStatus(),
            p.getStartDate(),
            p.getCompletionDate(),
            p.getServiceReport(),
            p.getCocCow(),
            p.getWorkUpdate(),
            p.getStatusToClient(),
            p.getBillingStatus(),
            p.getArchivedAt(),
            createdBy == null ? null : createdBy.getId(),
            createdBy == null ? null : createdBy.getFullName(),
            p.getCreatedAt(),
            p.getUpdatedAt(),
            p.getVersion(),
            rejectedCount,
            sharesPoWith
        );
    }
}
