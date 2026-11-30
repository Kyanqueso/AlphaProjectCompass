package com.alphacompass.api.controller;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.alphacompass.api.dto.invite.CreateInviteRequest;
import com.alphacompass.api.dto.invite.InviteLookupResponse;
import com.alphacompass.api.dto.invite.InviteResponse;
import com.alphacompass.api.dto.user.UserResponse;
import com.alphacompass.api.service.InviteService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/v1/invites")
@RequiredArgsConstructor
@Tag(name = "Invites")
public class InviteController {

    private final InviteService inviteService;

    @GetMapping
    @Operation(summary = "List invites not yet accepted, expired ones included (admin)")
    public List<InviteResponse> listOpen() {
        return inviteService.listOpen();
    }

    @PostMapping
    @Operation(summary = "Invite someone by email, valid 7 days (admin). Also 'Invite again' for an expired invite.")
    public ResponseEntity<InviteResponse> create(@Valid @RequestBody CreateInviteRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(inviteService.create(req));
    }

    @GetMapping("/token/{token}")
    @Operation(summary = "Look up an invite from its link (public): email, role, inviter, and pending/expired/accepted")
    public InviteLookupResponse lookup(@PathVariable String token) {
        return inviteService.lookup(token);
    }

    @PostMapping("/token/{token}/accept")
    @Operation(summary = "Accept an invite; creates my user profile. 409 if expired or already used.")
    public ResponseEntity<UserResponse> accept(@PathVariable String token) {
        return ResponseEntity.status(HttpStatus.CREATED).body(inviteService.accept(token));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Revoke an invite that hasn't been accepted (admin)")
    public ResponseEntity<Void> revoke(@PathVariable Integer id) {
        inviteService.revoke(id);
        return ResponseEntity.noContent().build();
    }
}
