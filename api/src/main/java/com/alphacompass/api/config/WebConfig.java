package com.alphacompass.api.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import com.alphacompass.api.security.ActiveUserInterceptor;

import lombok.RequiredArgsConstructor;

@Configuration
@RequiredArgsConstructor
public class WebConfig implements WebMvcConfigurer {

    private final ActiveUserInterceptor activeUserInterceptor;

    // New endpoints are covered automatically; only these work without a profile
    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(activeUserInterceptor)
                .addPathPatterns("/api/**")
                .excludePathPatterns(
                        "/api/v1/users/me",             // creates the profile on first sign-in
                        "/api/v1/invites/token/**",     // looking up and accepting an invite
                        "/api/v1/jobs/**");             // JobSecretCheck
    }
}
