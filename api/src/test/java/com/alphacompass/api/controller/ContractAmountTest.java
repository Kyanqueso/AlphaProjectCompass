package com.alphacompass.api.controller;

import static org.hamcrest.Matchers.hasSize;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;

import com.alphacompass.api.entity.Quotation;
import com.alphacompass.api.entity.User;
import com.alphacompass.api.repository.ProjectRepository;
import com.alphacompass.api.repository.QuotationRepository;
import com.alphacompass.api.service.UserService;

import jakarta.persistence.EntityManager;

@SpringBootTest
@ActiveProfiles("test")
@AutoConfigureMockMvc
@Transactional
class ContractAmountTest {

    @Autowired
    private MockMvc mvc;

    @Autowired
    private UserService userService;

    @Autowired
    private QuotationRepository quotationRepository;

    @Autowired
    private ProjectRepository projectRepository;

    @Autowired
    private EntityManager entityManager;

    private Integer quotationId;

    @BeforeEach
    void setUp() {
        userService.createUser("admin", "Ada Admin", "admin@test.local", User.Role.admin);
        Quotation quotation = new Quotation();
        quotation.setQuotationNo("Q-1");
        quotationId = quotationRepository.save(quotation).getId();
    }

    @Test
    void isOptional() throws Exception {
        create("").andExpect(status().isCreated()).andExpect(jsonPath("$.contractAmount").isEmpty());
    }

    @Test
    void canBeSetChangedAndCleared() throws Exception {
        create(", \"contractAmount\": 1250000.5").andExpect(status().isCreated())
                .andExpect(jsonPath("$.contractAmount").value(1250000.5));

        update("\"contractAmount\": 99.99").andExpect(status().isOk()).andExpect(jsonPath("$.contractAmount").value(99.99));
        mvc.perform(asAdmin(get("/api/v1/projects/" + projectId() + "/activity")))
                .andExpect(jsonPath("$.content[?(@.field == 'contract_amount' && @.oldValue == '1250000.50' && @.newValue == '99.99')]", hasSize(1)));

        update("\"clear\": [\"contractAmount\"]").andExpect(status().isOk()).andExpect(jsonPath("$.contractAmount").isEmpty());
    }

    @Test
    void theSameAmountIsNotLoggedAsAChange() throws Exception {
        create(", \"contractAmount\": 1500").andExpect(status().isCreated());
        update("\"contractAmount\": 1500.00").andExpect(status().isOk());
        mvc.perform(asAdmin(get("/api/v1/projects/" + projectId() + "/activity")))
                .andExpect(jsonPath("$.content[?(@.field == 'contract_amount')]", hasSize(0)));
    }

    @ParameterizedTest
    @ValueSource(strings = { "10.123", "-1", "12345678901234" })
    void rejectsAmountsThatDontFit(String amount) throws Exception {
        create(", \"contractAmount\": " + amount).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.contractAmount").exists());

        create("").andExpect(status().isCreated());
        update("\"contractAmount\": " + amount).andExpect(status().isBadRequest());
    }

    private ResultActions create(String extra) throws Exception {
        return send(post("/api/v1/projects"), "{\"quotationId\": " + quotationId + ", \"category\": \"audit\"" + extra + "}");
    }

    private ResultActions update(String fields) throws Exception {
        int version = projectRepository.findById(projectId()).orElseThrow().getVersion();
        return send(patch("/api/v1/projects/" + projectId()), "{\"version\": " + version + ", " + fields + "}");
    }

    // Every request starts from what's really in the database
    private ResultActions send(MockHttpServletRequestBuilder request, String body) throws Exception {
        entityManager.flush();
        entityManager.clear();
        return mvc.perform(asAdmin(request).contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private Integer projectId() {
        return projectRepository.findAll().getFirst().getId();
    }

    private MockHttpServletRequestBuilder asAdmin(MockHttpServletRequestBuilder request) {
        return request.with(jwt().jwt(t -> t.subject("admin")));
    }
}
