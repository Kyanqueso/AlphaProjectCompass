package com.alphacompass.api.controller;

import java.net.URI;
import java.util.List;

import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.alphacompass.api.dto.billing.BillableProjectResponse;
import com.alphacompass.api.dto.billing.BillingCountsResponse;
import com.alphacompass.api.dto.billing.BillingRecordRequest;
import com.alphacompass.api.dto.billing.BillingRecordResponse;
import com.alphacompass.api.entity.Project.BillingStatus;
import com.alphacompass.api.service.BillingService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
@Tag(name = "Billing")
public class BillingController {

    private final BillingService billingService;

    @GetMapping("/billing")
    @Operation(summary = "List billing records (status tab + search on project code or invoice #)")
    public Page<BillingRecordResponse> list(
            @RequestParam(required = false) BillingStatus status,
            @RequestParam(required = false) String q,
            @ParameterObject @PageableDefault(size = 20, sort = "project.projectCode") Pageable pageable) {
        return billingService.list(status, q, pageable);
    }

    @GetMapping("/billing/counts")
    @Operation(summary = "Record count per status tab (All / Ongoing / Invoicing / Collection done)")
    public BillingCountsResponse counts(@RequestParam(required = false) String q) {
        return billingService.counts(q);
    }

    @GetMapping("/billing/billable-projects")
    @Operation(summary = "Active projects without a billing record (for the Add dialog's Project dropdown)")
    public List<BillableProjectResponse> billableProjects() {
        return billingService.billableProjects();
    }

    @GetMapping("/billing/{id}")
    @Operation(summary = "Get a billing record by id")
    public BillingRecordResponse get(@PathVariable Integer id) {
        return billingService.get(id);
    }

    @GetMapping("/projects/{projectId}/billing")
    @Operation(summary = "A project's billing record (204 No Content if it has none yet)")
    public ResponseEntity<BillingRecordResponse> getForProject(@PathVariable Integer projectId) {
        return billingService.getForProject(projectId)
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.noContent().build());
    }

    @PostMapping("/billing")
    @Operation(summary = "Add a billing record to a project (admin). projectId is required.")
    public ResponseEntity<BillingRecordResponse> create(@Valid @RequestBody BillingRecordRequest req) {
        BillingRecordResponse created = billingService.create(req);
        return ResponseEntity.created(URI.create("/api/v1/billing/" + created.id())).body(created);
    }

    @PutMapping("/billing/{id}")
    @Operation(summary = "Replace a billing record's fields (admin). projectId is ignored.")
    public BillingRecordResponse update(@PathVariable Integer id, @Valid @RequestBody BillingRecordRequest req) {
        return billingService.update(id, req);
    }

    @DeleteMapping("/billing/{id}")
    @Operation(summary = "Remove a billing record (admin). The project goes back to ongoing.")
    public ResponseEntity<Void> delete(@PathVariable Integer id) {
        billingService.delete(id);
        return ResponseEntity.noContent().build();
    }
}
