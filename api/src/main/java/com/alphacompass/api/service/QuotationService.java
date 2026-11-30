package com.alphacompass.api.service;

import java.util.List;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.alphacompass.api.dto.purchaseorder.PurchaseOrderResponse;
import com.alphacompass.api.dto.quotation.QuotationRequest;
import com.alphacompass.api.dto.quotation.QuotationResponse;
import com.alphacompass.api.entity.Quotation;
import com.alphacompass.api.exception.ConflictException;
import com.alphacompass.api.exception.ResourceNotFoundException;
import com.alphacompass.api.mapper.PurchaseOrderMapper;
import com.alphacompass.api.mapper.QuotationMapper;
import com.alphacompass.api.repository.PurchaseOrderRepository;
import com.alphacompass.api.repository.QuotationRepository;
import com.alphacompass.api.security.CurrentUser;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class QuotationService {

    private final QuotationRepository quotationRepository;
    private final PurchaseOrderRepository purchaseOrderRepository;
    private final CurrentUser currentUser;

    // q = optional search on the quotation # (for the form's dropdown)
    public Page<QuotationResponse> list(String q, Pageable pageable) {
        Page<Quotation> page = q == null || q.isBlank()
                ? quotationRepository.findAll(pageable)
                : quotationRepository.findByQuotationNoContainingIgnoreCase(q.trim(), pageable);
        return page.map(QuotationMapper::toResponse);
    }

    public QuotationResponse get(Integer id) {
        return QuotationMapper.toResponse(findOrThrow(id));
    }

    public List<PurchaseOrderResponse> purchaseOrders(Integer id) {
        findOrThrow(id);    // 404 if the quotation doesn't exist
        return purchaseOrderRepository.findByQuotationId(id).stream()
                .map(PurchaseOrderMapper::toResponse)
                .toList();
    }

    @Transactional
    public QuotationResponse create(QuotationRequest req) {
        currentUser.requireAdmin();
        String quotationNo = req.quotationNo().trim();

        if (quotationRepository.existsByQuotationNo(quotationNo)) {
            throw new ConflictException("Quotation number already exists: " + quotationNo);
        }

        Quotation quotation = new Quotation();
        quotation.setQuotationNo(quotationNo);
        return QuotationMapper.toResponse(quotationRepository.save(quotation));
    }

    @Transactional
    public QuotationResponse update(Integer id, QuotationRequest req) {
        currentUser.requireAdmin();
        Quotation quotation = findOrThrow(id);
        String quotationNo = req.quotationNo().trim();

        boolean changed = !quotationNo.equals(quotation.getQuotationNo());
        if (changed && quotationRepository.existsByQuotationNo(quotationNo)) {
            throw new ConflictException("Quotation number already exists: " + quotationNo);
        }

        quotation.setQuotationNo(quotationNo);
        return QuotationMapper.toResponse(quotation);
    }

    private Quotation findOrThrow(Integer id) {
        return quotationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Quotation", id));
    }
}
