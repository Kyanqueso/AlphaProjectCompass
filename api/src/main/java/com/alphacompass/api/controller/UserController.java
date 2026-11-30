package com.alphacompass.api.controller;

import java.net.URI;

import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.alphacompass.api.dto.user.CreateUserRequest;
import com.alphacompass.api.dto.user.UpdateUserRoleRequest;
import com.alphacompass.api.dto.user.UserResponse;
import com.alphacompass.api.service.InviteService;
import com.alphacompass.api.service.UserService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/v1/users")
@RequiredArgsConstructor
@Tag(name = "Users")
public class UserController {

    private final UserService userService;
    private final InviteService inviteService;

    @GetMapping("/me")
    @Operation(summary = "Get the signed-in user; the first sign-in with a pending invite creates the profile")
    public UserResponse me() {
        return inviteService.meOrJoin();
    }

    @GetMapping
    @Operation(summary = "List users")
    public Page<UserResponse> list(@ParameterObject @PageableDefault(size = 20, sort = "fullName") Pageable pageable) {
        return userService.list(pageable);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get a user by id")
    public UserResponse get(@PathVariable String id) {
        return userService.get(id);
    }

    @PostMapping
    @Operation(summary = "Create a user (admin). Normally users are created by accepting an invite.")
    public ResponseEntity<UserResponse> create(@Valid @RequestBody CreateUserRequest req) {
        UserResponse created = userService.create(req);
        return ResponseEntity.created(URI.create("/api/v1/users/" + created.id())).body(created);
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Remove a user (admin). Their name stays on past activity. Can't remove the last admin.")
    public ResponseEntity<Void> remove(@PathVariable String id) {
        userService.remove(id);
        return ResponseEntity.noContent().build();
    }

    @PatchMapping("/{id}/role")
    @Operation(summary = "Change a user's role (admin)")
    public UserResponse updateRole(@PathVariable String id, @Valid @RequestBody UpdateUserRoleRequest req) {
        return userService.updateRole(id, req);
    }
}
