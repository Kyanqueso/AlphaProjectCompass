package com.alphacompass.api.dto.activity;

import java.time.LocalDateTime;

// Read-only: there's no request DTO because clients never write activity
public record ActivityResponse(
        Integer id,
        Integer projectId,
        String userId,
        String userName,
        String field,
        String oldValue,
        String newValue,
        LocalDateTime createdAt
) {}
