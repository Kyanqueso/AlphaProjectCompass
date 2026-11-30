package com.alphacompass.api.mapper;

import com.alphacompass.api.dto.quotation.QuotationResponse;
import com.alphacompass.api.entity.Quotation;

public final class QuotationMapper {
    private QuotationMapper() {
        // Private constructor to prevent instantiation
    }

    public static QuotationResponse toResponse(Quotation q) {
        return new QuotationResponse(
            q.getId(),
            q.getQuotationNo()
        );
    }
}
