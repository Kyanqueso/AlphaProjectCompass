package com.alphacompass.api.security;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;

/** Lets the scheduler run jobs with X-Job-Secret; anyone else must be an admin */
@Component
@RequiredArgsConstructor
public class JobSecretCheck {

    public static final String HEADER = "X-Job-Secret";

    private final CurrentUser currentUser;

    @Value("${app.job-secret:}")
    private String jobSecret;

    public void require(String providedSecret) {
        if (!jobSecret.isBlank() && providedSecret != null && MessageDigest.isEqual(
                jobSecret.getBytes(StandardCharsets.UTF_8), providedSecret.getBytes(StandardCharsets.UTF_8))) {
            return;
        }
        currentUser.requireAdmin();
    }
}
