package com.alphacompass.api.controller;

import java.util.Map;

import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.alphacompass.api.security.JobSecretCheck;
import com.alphacompass.api.service.OverdueCollectionService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;

// Background jobs: run by the daily schedule (X-Job-Secret) or by an admin from Swagger
@RestController
@RequestMapping("/api/v1/jobs")
@RequiredArgsConstructor
@Tag(name = "Jobs")
public class JobController {

    private final OverdueCollectionService overdueCollectionService;
    private final JobSecretCheck jobSecretCheck;

    @PostMapping("/overdue-collections")
    @Operation(summary = "Notify about invoices not collected after 30 days (X-Job-Secret or admin). Safe to run repeatedly.")
    public Map<String, Integer> overdueCollections(@RequestHeader(value = JobSecretCheck.HEADER, required = false) String secret) {
        jobSecretCheck.require(secret);
        return Map.of("notified", overdueCollectionService.notifyOverdue());
    }
}
