package com.alphacompass.api.dto.purchaseorder;

public record PurchaseOrderResponse(
        Integer id,
        String poNo,
        Integer quotationId,
        String quotationNo
) {}
