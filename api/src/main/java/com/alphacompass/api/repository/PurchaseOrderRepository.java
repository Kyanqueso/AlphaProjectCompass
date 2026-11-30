package com.alphacompass.api.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.alphacompass.api.entity.PurchaseOrder;

public interface PurchaseOrderRepository extends JpaRepository<PurchaseOrder, Integer> {

    Optional<PurchaseOrder> findByPoNo(String poNo);

    boolean existsByPoNo(String poNo);

    List<PurchaseOrder> findByQuotationId(Integer quotationId);
}
