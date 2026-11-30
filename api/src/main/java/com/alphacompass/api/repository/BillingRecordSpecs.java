package com.alphacompass.api.repository;

import java.util.ArrayList;
import java.util.List;

import org.springframework.data.jpa.domain.Specification;

import com.alphacompass.api.entity.BillingRecord;
import com.alphacompass.api.entity.Project;
import com.alphacompass.api.entity.Project.BillingStatus;

import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.Predicate;

// Billing page filter: status tab and search, archived projects excluded
public final class BillingRecordSpecs {

    private BillingRecordSpecs() {
    }

    public static Specification<BillingRecord> matching(BillingStatus status, String q) {
        return (root, query, cb) -> {
            Join<BillingRecord, Project> project = root.join("project");
            List<Predicate> where = new ArrayList<>();
            where.add(cb.isNull(project.get("archivedAt")));

            if (status != null) {
                where.add(cb.equal(root.get("status"), status));
            }
            if (q != null && !q.isBlank()) {
                String like = "%" + q.trim().toLowerCase() + "%";
                where.add(cb.or(
                        cb.like(cb.lower(project.get("projectCode")), like),
                        cb.like(cb.lower(root.get("invoiceNo")), like)));
            }
            return cb.and(where.toArray(Predicate[]::new));
        };
    }
}
