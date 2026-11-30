package com.alphacompass.api.security;

import java.util.Optional;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import com.alphacompass.api.entity.User;
import com.alphacompass.api.exception.ForbiddenException;
import com.alphacompass.api.exception.UnauthorizedException;
import com.alphacompass.api.repository.UserRepository;

import lombok.RequiredArgsConstructor;

/** Current user: from the Neon Auth token, or in dev from X-Dev-User / app.dev-user.id */
@Component
@RequiredArgsConstructor
public class CurrentUser {

    public static final String DEV_USER_HEADER = "X-Dev-User";

    private final UserRepository userRepository;

    @Value("${app.dev-user.id:}")
    private String devUserId;

    public String id() {
        Optional<String> tokenId = tokenId();
        if (tokenId.isPresent()) {
            return tokenId.get();
        }
        if (isDevMode()) {
            String header = devUserHeader();
            return header != null && !header.isBlank() ? header.trim() : devUserId;
        }
        throw new UnauthorizedException("Not signed in");
    }

    public boolean isDevMode() {
        return !devUserId.isBlank();
    }

    // The user id from a real sign-in token, if there is one (never the dev fallback)
    public Optional<String> tokenId() {
        return jwt().map(jwt -> jwt.getToken().getSubject());
    }

    // The email from a real sign-in token, lowercased
    public Optional<String> tokenEmail() {
        return jwt().map(jwt -> jwt.getToken().getClaimAsString("email"))
                .map(String::toLowerCase);
    }

    // True when Neon has confirmed the token's email
    public boolean tokenEmailVerified() {
        return jwt().map(jwt -> Boolean.TRUE.equals(jwt.getToken().getClaimAsBoolean("emailVerified"))).orElse(false);
    }

    // The name the person signed up with, if any
    public Optional<String> tokenName() {
        return jwt().map(jwt -> jwt.getToken().getClaimAsString("name")).filter(n -> !n.isBlank());
    }

    // The signed-in user's row in the users table
    public User user() {
        String id = id();
        User user = userRepository.findById(id)
                .orElseThrow(() -> new ForbiddenException("No user profile for this account. Accept an invite first."));
        if (user.isRemoved()) {
            throw new ForbiddenException("Your access was removed. Ask an admin to invite you again.");
        }
        return user;
    }

    // Throws 403 unless the signed-in user is an admin
    public User requireAdmin() {
        User user = user();
        if (user.getRole() != User.Role.admin) {
            throw new ForbiddenException("Admin only");
        }
        return user;
    }

    private Optional<JwtAuthenticationToken> jwt() {
        return SecurityContextHolder.getContext().getAuthentication() instanceof JwtAuthenticationToken jwt
                ? Optional.of(jwt)
                : Optional.empty();
    }

    private String devUserHeader() {
        return RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attrs
                ? attrs.getRequest().getHeader(DEV_USER_HEADER)
                : null;     // not in a web request (e.g. the startup seeder)
    }
}
