package com.alphacompass.api.repository;

import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import com.alphacompass.api.entity.Quotation;

public interface QuotationRepository extends JpaRepository<Quotation, Integer> {

    Optional<Quotation> findByQuotationNo(String quotationNo);

    boolean existsByQuotationNo(String quotationNo);

    // Search for the quotation dropdown
    Page<Quotation> findByQuotationNoContainingIgnoreCase(String q, Pageable pageable);
}
