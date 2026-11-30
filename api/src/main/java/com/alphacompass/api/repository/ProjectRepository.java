package com.alphacompass.api.repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.alphacompass.api.entity.Project;

// Specification support for the optional list filters (see ProjectSpecs)
public interface ProjectRepository extends JpaRepository<Project, Integer>, JpaSpecificationExecutor<Project> {

    // Load quotation, PO and creator in one query to avoid N+1
    @Override
    @EntityGraph(attributePaths = {"quotation", "purchaseOrder", "createdBy"})
    Page<Project> findAll(Specification<Project> spec, Pageable pageable);

    // Highest code with this prefix, e.g. PRJ-2026-0148 (used to compute the next one)
    Optional<Project> findTopByProjectCodeStartingWithOrderByProjectCodeDesc(String prefix);

    // Other projects on the same quotation (the "References" section)
    List<Project> findByQuotationIdAndIdNotOrderByProjectCodeAsc(Integer quotationId, Integer excludedId);

    boolean existsByPurchaseOrderId(Integer purchaseOrderId);

    // [poId, projectId, projectCode] of every project on these POs (for "Shares PO with ...")
    @Query("select p.purchaseOrder.id, p.id, p.projectCode from Project p where p.purchaseOrder.id in :poIds order by p.projectCode")
    List<Object[]> findCodesByPurchaseOrderIds(@Param("poIds") Collection<Integer> poIds);

    // Active projects with no billing record yet (the "Add billing record" dropdown)
    @Query("""
            select p from Project p
            where p.archivedAt is null
              and not exists (select b from BillingRecord b where b.project = p)
            order by p.projectCode
            """)
    List<Project> findActiveWithoutBillingRecord();
}
