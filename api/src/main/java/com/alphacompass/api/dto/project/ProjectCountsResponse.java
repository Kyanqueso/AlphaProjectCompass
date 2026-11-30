package com.alphacompass.api.dto.project;

// Tab counts on the Projects page (with the current search/filters applied)
public record ProjectCountsResponse(
        long active,
        long cancelled,
        long archive
) {}
