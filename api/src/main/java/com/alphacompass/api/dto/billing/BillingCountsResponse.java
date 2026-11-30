package com.alphacompass.api.dto.billing;

// Tab counts on the Billing page (with the current search applied)
public record BillingCountsResponse(
        long all,
        long ongoing,
        long invoicing,
        long collectionDone
) {}
