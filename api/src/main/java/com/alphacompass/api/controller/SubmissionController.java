package com.alphacompass.api.controller;

import java.net.URI;
import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.alphacompass.api.dto.submission.DecisionRequest;
import com.alphacompass.api.dto.submission.SubmissionRoundResponse;
import com.alphacompass.api.service.SubmissionService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

// Nested resource: submission rounds only exist inside a project
@RestController
@RequestMapping("/api/v1/projects/{projectId}/submissions")
@RequiredArgsConstructor
@Tag(name = "Submissions")
public class SubmissionController {

    private final SubmissionService submissionService;

    @GetMapping
    @Operation(summary = "List a project's submission rounds")
    public List<SubmissionRoundResponse> list(@PathVariable Integer projectId) {
        return submissionService.list(projectId);
    }

    @PostMapping
    @Operation(summary = "Submit a new round (admin). Fails if the latest round is still awaiting.")
    public ResponseEntity<SubmissionRoundResponse> submit(@PathVariable Integer projectId) {
        SubmissionRoundResponse created = submissionService.submit(projectId);
        URI location = URI.create("/api/v1/projects/" + projectId + "/submissions/" + created.id());
        return ResponseEntity.created(location).body(created);
    }

    @PatchMapping("/{roundId}/decision")
    @Operation(summary = "Record the client's decision on a round (admin)")
    public SubmissionRoundResponse decide(@PathVariable Integer projectId,
                                          @PathVariable Integer roundId,
                                          @Valid @RequestBody DecisionRequest req) {
        return submissionService.decide(projectId, roundId, req);
    }

    @DeleteMapping("/{roundId}/decision")
    @Operation(summary = "Undo an approval: the latest round goes back to awaiting (admin, before invoicing)")
    public SubmissionRoundResponse undoApproval(@PathVariable Integer projectId, @PathVariable Integer roundId) {
        return submissionService.undoApproval(projectId, roundId);
    }
}
