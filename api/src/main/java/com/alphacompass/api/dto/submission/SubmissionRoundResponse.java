package com.alphacompass.api.dto.submission;

import java.time.LocalDateTime;

import com.alphacompass.api.entity.SubmissionRound;

public record SubmissionRoundResponse(
        Integer id,
        Integer projectId,
        Integer roundNo,
        LocalDateTime submittedAt,
        String submittedByName,         // null for rounds from before this was recorded
        SubmissionRound.Decision decision,
        LocalDateTime decidedAt,
        String clientNote
) {}
