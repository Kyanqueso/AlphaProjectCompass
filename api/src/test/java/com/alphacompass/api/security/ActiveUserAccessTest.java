package com.alphacompass.api.security;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDateTime;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import com.alphacompass.api.entity.Invite;
import com.alphacompass.api.entity.User;
import com.alphacompass.api.repository.InviteRepository;
import com.alphacompass.api.service.UserService;

// Same security as prod (no dev user), on an in-memory database
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:sqlite::memory:",
        "spring.datasource.driver-class-name=org.sqlite.JDBC",
        "spring.datasource.hikari.maximum-pool-size=1",
        "spring.jpa.database-platform=org.hibernate.community.dialect.SQLiteDialect",
        "spring.jpa.hibernate.ddl-auto=create",
        "spring.flyway.enabled=false",
        "app.auth.neon-url=https://neon.test.invalid/neondb/auth",
        "app.job-secret=test-secret"
})
@ActiveProfiles("test")
@AutoConfigureMockMvc
@Transactional
class ActiveUserAccessTest {

    @Autowired
    private MockMvc mvc;

    @Autowired
    private UserService userService;

    @Autowired
    private InviteRepository inviteRepository;

    @BeforeEach
    void users() {
        userService.createUser("viewer", "Vi Viewer", "viewer@test.local", User.Role.viewer);
        userService.createUser("removed", "Rae Removed", "removed@test.local", User.Role.viewer)
                .setRemovedAt(LocalDateTime.now());
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "/api/v1/projects", "/api/v1/projects/counts", "/api/v1/dashboard", "/api/v1/users", "/api/v1/users/viewer",
            "/api/v1/quotations", "/api/v1/purchase-orders", "/api/v1/billing", "/api/v1/billing/counts", "/api/v1/notifications",
            "/api/v1/notifications/unread-count"
    })
    void readingNeedsAnActiveProfile(String path) throws Exception {
        mvc.perform(get(path)).andExpect(status().isUnauthorized());
        mvc.perform(get(path).with(jwt().jwt(t -> t.subject("stranger")))).andExpect(status().isForbidden());
        mvc.perform(get(path).with(jwt().jwt(t -> t.subject("removed"))))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.detail").value("Your access was removed. Ask an admin to invite you again."));
        mvc.perform(get(path).with(jwt().jwt(t -> t.subject("viewer")))).andExpect(status().isOk());
    }

    @Test
    void firstSignInWithAnInviteStillCreatesTheProfile() throws Exception {
        Invite invite = new Invite();
        invite.setToken("invite-token");
        invite.setEmail("new@test.local");
        invite.setFullName("New Person");
        invite.setRole(User.Role.viewer);
        invite.setExpiresAt(LocalDateTime.now().plusDays(1));
        inviteRepository.save(invite);

        mvc.perform(get("/api/v1/invites/token/invite-token")).andExpect(status().isOk());

        var newPerson = jwt().jwt(t -> t.subject("new").claim("email", "new@test.local").claim("emailVerified", true));
        mvc.perform(get("/api/v1/projects").with(newPerson)).andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/users/me").with(newPerson)).andExpect(status().isOk());
        mvc.perform(get("/api/v1/projects").with(newPerson)).andExpect(status().isOk());
    }

    @Test
    void theScheduleStillRunsJobsWithItsSecret() throws Exception {
        mvc.perform(post("/api/v1/jobs/overdue-collections").header(JobSecretCheck.HEADER, "test-secret"))
                .andExpect(status().isOk());
        mvc.perform(post("/api/v1/jobs/overdue-collections").header(JobSecretCheck.HEADER, "wrong"))
                .andExpect(status().isUnauthorized());
    }
}
