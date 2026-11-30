package com.alphacompass.api.dto.notification;

// Wrapped in an object (not a bare number) so fields can be added later without breaking clients
public record UnreadCountResponse(
        long count
) {}
