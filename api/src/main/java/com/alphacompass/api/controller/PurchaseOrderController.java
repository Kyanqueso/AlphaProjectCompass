package com.alphacompass.api.controller;

import java.net.URI;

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
import org.springframework.web.bind.annotation.RestController;

import com.alphacompass.api.dto.purchaseorder.PurchaseOrderRequest;
import com.alphacompass.api.dto.purchaseorder.PurchaseOrderResponse;
import com.alphacompass.api.service.PurchaseOrderService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/v1/purchase-orders")
@RequiredArgsConstructor
@Tag(name = "Purchase Orders")
public class PurchaseOrderController {

    private final PurchaseOrderService purchaseOrderService;

    @GetMapping
    @Operation(summary = "List purchase orders")
    public Page<PurchaseOrderResponse> list(@ParameterObject @PageableDefault(size = 20, sort = "poNo") Pageable pageable) {
        return purchaseOrderService.list(pageable);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get a purchase order by id")
    public PurchaseOrderResponse get(@PathVariable Integer id) {
        return purchaseOrderService.get(id);
    }

    @PostMapping
    @Operation(summary = "Create a purchase order (admin)")
    public ResponseEntity<PurchaseOrderResponse> create(@Valid @RequestBody PurchaseOrderRequest req) {
        PurchaseOrderResponse created = purchaseOrderService.create(req);
        return ResponseEntity.created(URI.create("/api/v1/purchase-orders/" + created.id())).body(created);
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update a purchase order (admin)")
    public PurchaseOrderResponse update(@PathVariable Integer id, @Valid @RequestBody PurchaseOrderRequest req) {
        return purchaseOrderService.update(id, req);
    }
}
