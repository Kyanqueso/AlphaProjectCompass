package com.alphacompass.api.mapper;

import com.alphacompass.api.dto.purchaseorder.PurchaseOrderResponse;
import com.alphacompass.api.entity.PurchaseOrder;

public final class PurchaseOrderMapper {
    private PurchaseOrderMapper() {
        // Private constructor to prevent instantiation
    }

    public static PurchaseOrderResponse toResponse(PurchaseOrder po) {
        return new PurchaseOrderResponse(
            po.getId(),
            po.getPoNo(),
            po.getQuotation().getId(),
            po.getQuotation().getQuotationNo()
        );
    }
}
