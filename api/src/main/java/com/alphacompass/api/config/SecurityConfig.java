package com.alphacompass.api.config;

import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import com.alphacompass.api.security.CurrentUser;
import com.alphacompass.api.security.JobSecretCheck;
import com.alphacompass.api.security.NeonJwtDecoder;

@Configuration
public class SecurityConfig {

    private static final Logger log = LoggerFactory.getLogger(SecurityConfig.class);

    @Value("${app.cors.allowed-origins}")
    private List<String> allowedOrigins;

    @Value("${app.auth.neon-url:}")
    private String neonAuthUrl;

    @Value("${app.dev-user.id:}")
    private String devUserId;

    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        boolean devMode = !devUserId.isBlank();
        boolean neonAuth = !neonAuthUrl.isBlank();

        http.csrf(csrf -> csrf.disable())                       // token-based API, no cookies
            .cors(Customizer.withDefaults())
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(requests -> {
                requests.requestMatchers("/swagger-ui.html", "/swagger-ui/**", "/v3/api-docs/**").permitAll()
                        .requestMatchers("/actuator/health", "/actuator/health/**").permitAll()
                        // Let /error through so real errors (like a 500) don't show up as a 403
                        .requestMatchers("/error").permitAll()
                        // Scheduled jobs check their own secret header (JobSecretCheck)
                        .requestMatchers("/api/v1/jobs/**").permitAll()
                        // Local invite links look the invite up before the person has an account
                        .requestMatchers(HttpMethod.GET, "/api/v1/invites/token/**").permitAll();
                if (devMode) {
                    // Dev: X-Dev-User picks the user; a Neon token still wins when one is sent
                    requests.requestMatchers("/api/**").permitAll();
                }
                requests.anyRequest().authenticated();
            });

        if (neonAuth) {
            http.oauth2ResourceServer(o -> o.jwt(jwt -> jwt.decoder(new NeonJwtDecoder(neonAuthUrl))));
        } else if (!devMode) {
            log.warn("NEON_AUTH_URL is not set: every API request will be refused");
        }
        return http.build();
    }

    @Bean
    CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOrigins(allowedOrigins);
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("Authorization", "Content-Type", CurrentUser.DEV_USER_HEADER, JobSecretCheck.HEADER));
        config.setExposedHeaders(List.of("Location"));

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }
}
