package com.alphacompass.api.controller;

import java.net.URI;
import java.util.List;

import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.alphacompass.api.dto.purchaseorder.PurchaseOrderResponse;
import com.alphacompass.api.dto.quotation.QuotationRequest;
import com.alphacompass.api.dto.quotation.QuotationResponse;
import com.alphacompass.api.service.QuotationService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/v1/quotations")
@RequiredArgsConstructor
@Tag(name = "Quotations")
public class QuotationController {

    private final QuotationService quotationService;

    @GetMapping
    @Operation(summary = "List quotations (q = optional search on the quotation #)")
    public Page<QuotationResponse> list(
            @RequestParam(required = false) String q,
            @ParameterObject @PageableDefault(size = 20, sort = "quotationNo") Pageable pageable) {
        return quotationService.list(q, pageable);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get a quotation by id")
    public QuotationResponse get(@PathVariable Integer id) {
        return quotationService.get(id);
    }

    @GetMapping("/{id}/purchase-orders")
    @Operation(summary = "List the purchase orders of a quotation")
    public List<PurchaseOrderResponse> purchaseOrders(@PathVariable Integer id) {
        return quotationService.purchaseOrders(id);
    }

    @PostMapping
    @Operation(summary = "Create a quotation (admin)")
    public ResponseEntity<QuotationResponse> create(@Valid @RequestBody QuotationRequest req) {
        QuotationResponse created = quotationService.create(req);
        return ResponseEntity.created(URI.create("/api/v1/quotations/" + created.id())).body(created);
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update a quotation (admin)")
    public QuotationResponse update(@PathVariable Integer id, @Valid @RequestBody QuotationRequest req) {
        return quotationService.update(id, req);
    }
}
