package com.alphacompass.api.mapper;

import com.alphacompass.api.dto.submission.SubmissionRoundResponse;
import com.alphacompass.api.entity.SubmissionRound;

public final class SubmissionRoundMapper {
    private SubmissionRoundMapper() {
        // Private constructor to prevent instantiation
    }

    public static SubmissionRoundResponse toResponse(SubmissionRound r) {
        return new SubmissionRoundResponse(
            r.getId(),
            r.getProject().getId(),
            r.getRoundNo(),
            r.getSubmittedAt(),
            r.getSubmittedBy() == null ? null : r.getSubmittedBy().getFullName(),
            r.getDecision(),
            r.getDecidedAt(),
            r.getClientNote()
        );
    }
}
