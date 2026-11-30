package com.alphacompass.api.dto.purchaseorder;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

// Used for both create (POST) and update (PUT)
public record PurchaseOrderRequest(
        @NotBlank String poNo,
        @NotNull Integer quotationId
) {}
