package com.alphacompass.api.repository;

import java.util.ArrayList;
import java.util.List;

import org.springframework.data.jpa.domain.Specification;

import com.alphacompass.api.dto.project.ProjectFilter;
import com.alphacompass.api.dto.project.ProjectTab;
import com.alphacompass.api.entity.Project;
import com.alphacompass.api.entity.Project.WorkUpdate;
import com.alphacompass.api.entity.PurchaseOrder;
import com.alphacompass.api.entity.Quotation;

import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Predicate;

/** Builds the projects list WHERE clause from whichever filters are set */
public final class ProjectSpecs {

    private ProjectSpecs() {
    }

    public static Specification<Project> matching(ProjectTab tab, ProjectFilter filter) {
        return (root, query, cb) -> {
            List<Predicate> where = new ArrayList<>();

            // Tabs: Active / Cancelled (work updates = cancelled) / Archive
            switch (tab) {
                case archive -> where.add(cb.isNotNull(root.get("archivedAt")));
                case cancelled -> {
                    where.add(cb.isNull(root.get("archivedAt")));
                    where.add(cb.equal(root.get("workUpdate"), WorkUpdate.cancelled));
                }
                case active -> {
                    where.add(cb.isNull(root.get("archivedAt")));
                    where.add(cb.or(
                            cb.isNull(root.get("workUpdate")),
                            cb.notEqual(root.get("workUpdate"), WorkUpdate.cancelled)));
                }
            }

            if (filter.category() != null) {
                where.add(cb.equal(root.get("category"), filter.category()));
            }
            if (filter.workStatus() != null) {
                where.add(cb.equal(root.get("workStatus"), filter.workStatus()));
            }
            if (filter.clientStatus() != null) {
                where.add(cb.equal(root.get("statusToClient"), filter.clientStatus()));
            }

            // Search: project code, quotation #, PO/WO # or description (case-insensitive "contains")
            if (filter.q() != null && !filter.q().isBlank()) {
                String like = "%" + filter.q().trim().toLowerCase() + "%";
                Join<Project, Quotation> quotation = root.join("quotation");
                Join<Project, PurchaseOrder> po = root.join("purchaseOrder", JoinType.LEFT);   // PO may be blank
                where.add(cb.or(
                        cb.like(cb.lower(root.get("projectCode")), like),
                        cb.like(cb.lower(quotation.get("quotationNo")), like),
                        cb.like(cb.lower(po.get("poNo")), like),
                        cb.like(cb.lower(root.get("description")), like)));
            }

            return cb.and(where.toArray(Predicate[]::new));
        };
    }
}
