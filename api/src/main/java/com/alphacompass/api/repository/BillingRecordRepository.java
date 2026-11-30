package com.alphacompass.api.repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.alphacompass.api.entity.BillingRecord;
import com.alphacompass.api.entity.Project.BillingStatus;

public interface BillingRecordRepository extends JpaRepository<BillingRecord, Integer>, JpaSpecificationExecutor<BillingRecord> {

    @Override
    @EntityGraph(attributePaths = "project")
    Page<BillingRecord> findAll(Specification<BillingRecord> spec, Pageable pageable);

    Optional<BillingRecord> findByProjectId(Integer projectId);

    boolean existsByProjectId(Integer projectId);

    boolean existsByInvoiceNo(String invoiceNo);

    // Invoiced on/before the cutoff, not collected, not yet notified, on active projects
    @Query("""
            select b from BillingRecord b join fetch b.project p
            where b.invoiceNo is not null
              and b.invoiceDate <= :cutoff
              and b.collectedDate is null
              and b.status <> :done
              and b.overdueNotifiedAt is null
              and p.archivedAt is null
            """)
    List<BillingRecord> findOverdueUncollected(@Param("cutoff") LocalDate cutoff, @Param("done") BillingStatus done);

    // Bulk delete in one SQL statement (used by "delete project permanently")
    @Modifying
    @Query("delete from BillingRecord b where b.project.id = :projectId")
    void deleteByProjectId(@Param("projectId") Integer projectId);
}
