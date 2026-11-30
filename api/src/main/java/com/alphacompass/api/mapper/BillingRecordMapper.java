package com.alphacompass.api.mapper;

import com.alphacompass.api.dto.billing.BillingRecordResponse;
import com.alphacompass.api.entity.BillingRecord;
import com.alphacompass.api.entity.Project;

public final class BillingRecordMapper {

    private BillingRecordMapper() {
        // Private constructor to prevent instantiation
    }

    public static BillingRecordResponse toResponse(BillingRecord b) {
        Project project = b.getProject();
        return new BillingRecordResponse(
            b.getId(),
            project.getId(),
            project.getProjectCode(),
            project.getDescription(),
            b.getInvoiceNo(),
            b.getInvoiceDate(),
            b.getCollectedDate(),
            b.getStatus(),
            b.getCreatedAt(),
            b.getUpdatedAt()
        );
    }
}
