package com.alphacompass.api.dto.quotation;

import jakarta.validation.constraints.NotBlank;

// Used for both create (POST) and update (PUT)
public record QuotationRequest(
        @NotBlank String quotationNo
) {}
