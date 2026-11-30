package com.alphacompass.api.dto.billing;

// An option in the "Add billing record" Project dropdown
public record BillableProjectResponse(
        Integer id,
        String projectCode,
        String description
) {}
