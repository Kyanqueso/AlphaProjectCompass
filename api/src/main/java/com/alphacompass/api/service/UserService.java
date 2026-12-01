package com.alphacompass.api.service;

import java.time.LocalDateTime;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.alphacompass.api.dto.user.CreateUserRequest;
import com.alphacompass.api.dto.user.UpdateUserRoleRequest;
import com.alphacompass.api.dto.user.UserResponse;
import com.alphacompass.api.entity.NotificationSettings;
import com.alphacompass.api.entity.User;
import com.alphacompass.api.exception.ConflictException;
import com.alphacompass.api.exception.ResourceNotFoundException;
import com.alphacompass.api.mapper.UserMapper;
import com.alphacompass.api.repository.NotificationSettingsRepository;
import com.alphacompass.api.repository.UserRepository;
import com.alphacompass.api.security.CurrentUser;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class UserService {

    private final UserRepository userRepository;
    private final NotificationSettingsRepository settingsRepository;
    private final CurrentUser currentUser;

    // Active users only (removed users are hidden)
    public Page<UserResponse> list(Pageable pageable) {
        return userRepository.findByRemovedAtIsNull(pageable).map(UserMapper::toResponse);
    }

    public UserResponse get(String id) {
        return UserMapper.toResponse(findActiveOrThrow(id));
    }

    @Transactional
    public UserResponse create(CreateUserRequest req) {
        currentUser.requireAdmin();
        String email = req.email().trim().toLowerCase();

        if (userRepository.existsById(req.id())) {
            throw new ConflictException("User already exists: " + req.id());
        }
        if (userRepository.existsByEmailAndRemovedAtIsNull(email)) {
            throw new ConflictException("Email already in use: " + email);
        }
        return UserMapper.toResponse(createUser(req.id(), req.fullName().trim(), email, req.role()));
    }

    @Transactional
    public UserResponse updateRole(String id, UpdateUserRoleRequest req) {
        currentUser.requireAdmin();
        User user = findActiveOrThrow(id);

        boolean demotingAnAdmin = user.getRole() == User.Role.admin && req.role() != User.Role.admin;
        if (demotingAnAdmin) {
            requireAnotherAdmin();
        }

        user.setRole(req.role());   // no save() needed: changes to a loaded entity are saved on commit
        return UserMapper.toResponse(user);
    }

    // Soft delete: keeps the row for history but hides and disables the user
    @Transactional
    public void remove(String id) {
        User admin = currentUser.requireAdmin();
        User user = findActiveOrThrow(id);
        if (user.getId().equals(admin.getId())) {
            throw new ConflictException("You can't remove yourself");
        }
        if (user.getRole() == User.Role.admin) {
            requireAnotherAdmin();
        }
        user.setRemovedAt(LocalDateTime.now());
    }

    // Creates the user and their default notification settings
    @Transactional
    public User createUser(String id, String fullName, String email, User.Role role) {
        User user = new User();
        user.setId(id);
        user.setFullName(fullName);
        user.setEmail(email);
        user.setRole(role);

        // flush now so @CreationTimestamp fills createdAt before callers build a response
        User saved = userRepository.saveAndFlush(user);
        settingsRepository.save(new NotificationSettings(saved));
        return saved;
    }

    private void requireAnotherAdmin() {
        if (userRepository.countByRoleAndRemovedAtIsNull(User.Role.admin) <= 1) {
            throw new ConflictException("There must always be at least one admin");
        }
    }

    private User findActiveOrThrow(String id) {
        return userRepository.findById(id)
                .filter(u -> !u.isRemoved())
                .orElseThrow(() -> new ResourceNotFoundException("User", id));
    }
}
