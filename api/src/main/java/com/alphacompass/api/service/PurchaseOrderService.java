package com.alphacompass.api.service;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.alphacompass.api.dto.purchaseorder.PurchaseOrderRequest;
import com.alphacompass.api.dto.purchaseorder.PurchaseOrderResponse;
import com.alphacompass.api.entity.PurchaseOrder;
import com.alphacompass.api.entity.Quotation;
import com.alphacompass.api.exception.ConflictException;
import com.alphacompass.api.exception.ResourceNotFoundException;
import com.alphacompass.api.mapper.PurchaseOrderMapper;
import com.alphacompass.api.repository.ProjectRepository;
import com.alphacompass.api.repository.PurchaseOrderRepository;
import com.alphacompass.api.repository.QuotationRepository;
import com.alphacompass.api.security.CurrentUser;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class PurchaseOrderService {

    private final PurchaseOrderRepository purchaseOrderRepository;
    private final QuotationRepository quotationRepository;
    private final ProjectRepository projectRepository;
    private final CurrentUser currentUser;

    public Page<PurchaseOrderResponse> list(Pageable pageable) {
        return purchaseOrderRepository.findAll(pageable).map(PurchaseOrderMapper::toResponse);
    }

    public PurchaseOrderResponse get(Integer id) {
        return PurchaseOrderMapper.toResponse(findOrThrow(id));
    }

    @Transactional
    public PurchaseOrderResponse create(PurchaseOrderRequest req) {
        currentUser.requireAdmin();
        String poNo = req.poNo().trim();

        if (purchaseOrderRepository.existsByPoNo(poNo)) {
            throw new ConflictException("PO number already exists: " + poNo);
        }

        PurchaseOrder po = new PurchaseOrder();
        po.setPoNo(poNo);
        po.setQuotation(findQuotation(req.quotationId()));
        return PurchaseOrderMapper.toResponse(purchaseOrderRepository.save(po));
    }

    @Transactional
    public PurchaseOrderResponse update(Integer id, PurchaseOrderRequest req) {
        currentUser.requireAdmin();
        PurchaseOrder po = findOrThrow(id);
        String poNo = req.poNo().trim();

        boolean changed = !poNo.equals(po.getPoNo());
        if (changed && purchaseOrderRepository.existsByPoNo(poNo)) {
            throw new ConflictException("PO number already exists: " + poNo);
        }

        // Projects using this PO must stay on the PO's quotation, so a used PO can't move
        boolean quotationChanged = !po.getQuotation().getId().equals(req.quotationId());
        if (quotationChanged && projectRepository.existsByPurchaseOrderId(id)) {
            throw new ConflictException("PO " + po.getPoNo() + " is used by projects, so its quotation can't change");
        }

        po.setPoNo(poNo);
        po.setQuotation(findQuotation(req.quotationId()));
        return PurchaseOrderMapper.toResponse(po);
    }

    private PurchaseOrder findOrThrow(Integer id) {
        return purchaseOrderRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Purchase order", id));
    }

    private Quotation findQuotation(Integer id) {
        return quotationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Quotation", id));
    }
}
