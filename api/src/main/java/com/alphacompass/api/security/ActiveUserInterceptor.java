package com.alphacompass.api.security;

import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;

/** A valid token isn't enough: the person must also have a profile that wasn't removed */
@Component
@RequiredArgsConstructor
public class ActiveUserInterceptor implements HandlerInterceptor {

    private final CurrentUser currentUser;

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        currentUser.user();     // throws 401/403, which GlobalExceptionHandler turns into JSON
        return true;
    }
}
