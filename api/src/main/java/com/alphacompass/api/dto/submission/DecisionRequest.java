package com.alphacompass.api.dto.submission;

import com.alphacompass.api.entity.SubmissionRound;

import jakarta.validation.constraints.NotNull;

// The client's answer on a round (approved or disapproved)
public record DecisionRequest(
        @NotNull SubmissionRound.Decision decision,
        String clientNote
) {}
