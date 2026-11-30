package com.alphacompass.api.service;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.alphacompass.api.dto.invite.CreateInviteRequest;
import com.alphacompass.api.dto.invite.InviteLookupResponse;
import com.alphacompass.api.dto.invite.InviteResponse;
import com.alphacompass.api.dto.user.UserResponse;
import com.alphacompass.api.entity.Invite;
import com.alphacompass.api.entity.User;
import com.alphacompass.api.exception.ConflictException;
import com.alphacompass.api.exception.ForbiddenException;
import com.alphacompass.api.exception.ResourceNotFoundException;
import com.alphacompass.api.exception.UnauthorizedException;
import com.alphacompass.api.mapper.InviteMapper;
import com.alphacompass.api.mapper.UserMapper;
import com.alphacompass.api.repository.InviteRepository;
import com.alphacompass.api.repository.UserRepository;
import com.alphacompass.api.security.CurrentUser;

import lombok.RequiredArgsConstructor;

/** Invites: Neon emails them in prod (dev logs the link); the first sign-in with a pending invite creates the user */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class InviteService {

    private static final Logger log = LoggerFactory.getLogger(InviteService.class);

    private final InviteRepository inviteRepository;
    private final UserRepository userRepository;
    private final UserService userService;
    private final CurrentUser currentUser;

    @Value("${app.invite-expiry-days:7}")
    private int expiryDays;

    @Value("${app.frontend-url}")
    private String frontendUrl;

    @Value("${app.bootstrap-admin-email:}")
    private String bootstrapAdminEmail;

    // Invites not accepted yet (expired ones included; check expiresAt)
    public List<InviteResponse> listOpen() {
        currentUser.requireAdmin();
        return inviteRepository.findByAcceptedAtIsNull().stream()
                .map(InviteMapper::toResponse)
                .toList();
    }

    // Also used for "Invite again": an expired invite for the email is replaced by a new one
    @Transactional
    public InviteResponse create(CreateInviteRequest req) {
        User admin = currentUser.requireAdmin();
        String email = req.email().trim().toLowerCase();
        LocalDateTime now = LocalDateTime.now();

        if (userRepository.existsByEmailAndRemovedAtIsNull(email)) {
            throw new ConflictException("A user with this email already exists");
        }
        boolean hasPendingInvite = inviteRepository.findFirstByEmailAndAcceptedAtIsNullOrderByExpiresAtDesc(email)
                .filter(i -> i.isPending(now))
                .isPresent();
        if (hasPendingInvite) {
            throw new ConflictException("This email already has a pending invite");
        }
        inviteRepository.deleteByEmailAndAcceptedAtIsNull(email);     // only expired ones are left

        Invite invite = new Invite();
        invite.setToken(UUID.randomUUID().toString());
        invite.setEmail(email);
        invite.setFullName(req.fullName().trim());
        invite.setRole(req.role());
        invite.setInvitedBy(admin);
        invite.setExpiresAt(now.plusDays(expiryDays));
        Invite saved = inviteRepository.save(invite);

        // Prod: the frontend asks Neon to email the invite. Dev: the link is logged instead.
        if (currentUser.isDevMode()) {
            log.info("Invite link for {}: {}/invite/{}", email, frontendUrl, saved.getToken());
        }
        return InviteMapper.toResponse(saved);
    }

    // Public: the invite page calls this before the person has an account
    public InviteLookupResponse lookup(String token) {
        Invite invite = findByTokenOrThrow(token);
        User invitedBy = invite.getInvitedBy();

        InviteLookupResponse.Status status;
        if (invite.getAcceptedAt() != null) {
            status = InviteLookupResponse.Status.accepted;
        } else if (!invite.isPending(LocalDateTime.now())) {
            status = InviteLookupResponse.Status.expired;
        } else {
            status = InviteLookupResponse.Status.pending;
        }
        return new InviteLookupResponse(invite.getEmail(), invite.getFullName(), invite.getRole(),
                invitedBy == null ? null : invitedBy.getFullName(), invite.getExpiresAt(), status);
    }

    @Transactional
    public UserResponse accept(String token) {
        Invite invite = findByTokenOrThrow(token);
        LocalDateTime now = LocalDateTime.now();
        if (!invite.isPending(now)) {
            throw new ConflictException("This invite has expired or was already used");
        }

        // With a real sign-in token, it must be for the invited email
        Optional<String> tokenEmail = currentUser.tokenEmail();
        if (tokenEmail.isPresent() && !tokenEmail.get().equals(invite.getEmail())) {
            throw new ForbiddenException("This invite is for " + invite.getEmail());
        }
        String userId = currentUser.tokenId().orElseGet(() -> {
            if (!currentUser.isDevMode()) {
                throw new UnauthorizedException("Not signed in");
            }
            return "local-" + UUID.randomUUID();    // dev only: no Neon account to take the id from
        });

        if (userRepository.findById(userId).filter(u -> !u.isRemoved()).isPresent()) {
            throw new ConflictException("You already have an account");
        }
        return UserMapper.toResponse(join(userId, invite, now));
    }

    // GET /users/me: the profile, created on first sign-in from a pending invite (or for the first admin)
    @Transactional
    public UserResponse meOrJoin() {
        String userId = currentUser.id();
        Optional<User> existing = userRepository.findById(userId).filter(u -> !u.isRemoved());
        if (existing.isPresent()) {
            return UserMapper.toResponse(existing.get());
        }

        Optional<String> email = currentUser.tokenEmail().filter(e -> currentUser.tokenEmailVerified());
        if (email.isPresent()) {
            LocalDateTime now = LocalDateTime.now();
            Optional<Invite> invite = inviteRepository.findFirstByEmailAndAcceptedAtIsNullOrderByExpiresAtDesc(email.get())
                    .filter(i -> i.isPending(now));
            if (invite.isPresent()) {
                return UserMapper.toResponse(join(userId, invite.get(), now));
            }
            if (isBootstrapAdmin(email.get())) {
                String name = currentUser.tokenName().orElse(email.get());
                return UserMapper.toResponse(activate(userId, name, email.get(), User.Role.admin));
            }
        }
        return UserMapper.toResponse(currentUser.user());   // no profile and nothing to join: the usual 403
    }

    @Transactional
    public void revoke(Integer id) {
        currentUser.requireAdmin();
        Invite invite = inviteRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Invite", id));
        if (invite.getAcceptedAt() != null) {
            throw new ConflictException("Invite was already accepted");
        }
        inviteRepository.delete(invite);
    }

    // Creates the user from an invite and marks it accepted
    private User join(String userId, Invite invite, LocalDateTime now) {
        User user = activate(userId, invite.getFullName(), invite.getEmail(), invite.getRole());
        invite.setAcceptedAt(now);
        return user;
    }

    // A removed user who comes back gets their old row (same id = same Neon account)
    private User activate(String userId, String fullName, String email, User.Role role) {
        return userRepository.findById(userId)
                .map(existing -> {
                    existing.setRemovedAt(null);
                    existing.setFullName(fullName);
                    existing.setEmail(email);
                    existing.setRole(role);
                    return existing;
                })
                .orElseGet(() -> userService.createUser(userId, fullName, email, role));
    }

    // BOOTSTRAP_ADMIN_EMAIL becomes the first admin (in prod only while there are no admins)
    private boolean isBootstrapAdmin(String email) {
        return !bootstrapAdminEmail.isBlank()
                && bootstrapAdminEmail.trim().equalsIgnoreCase(email)
                && (currentUser.isDevMode() || userRepository.countByRoleAndRemovedAtIsNull(User.Role.admin) == 0);
    }

    private Invite findByTokenOrThrow(String token) {
        return inviteRepository.findByToken(token)
                .orElseThrow(() -> new ResourceNotFoundException("Invite", token));
    }
}
