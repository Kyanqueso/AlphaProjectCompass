package com.alphacompass.api.service;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Objects;
import java.util.Optional;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.alphacompass.api.dto.billing.BillableProjectResponse;
import com.alphacompass.api.dto.billing.BillingCountsResponse;
import com.alphacompass.api.dto.billing.BillingRecordRequest;
import com.alphacompass.api.dto.billing.BillingRecordResponse;
import com.alphacompass.api.entity.Activity;
import com.alphacompass.api.entity.BillingRecord;
import com.alphacompass.api.entity.Notification.NotificationType;
import com.alphacompass.api.entity.Project;
import com.alphacompass.api.entity.Project.BillingStatus;
import com.alphacompass.api.entity.Project.StatusToClient;
import com.alphacompass.api.entity.User;
import com.alphacompass.api.event.ProjectEvent;
import com.alphacompass.api.exception.BadRequestException;
import com.alphacompass.api.exception.ConflictException;
import com.alphacompass.api.exception.ResourceNotFoundException;
import com.alphacompass.api.mapper.BillingRecordMapper;
import com.alphacompass.api.repository.ActivityRepository;
import com.alphacompass.api.repository.BillingRecordRepository;
import com.alphacompass.api.repository.BillingRecordSpecs;
import com.alphacompass.api.repository.ProjectRepository;
import com.alphacompass.api.security.CurrentUser;

import lombok.RequiredArgsConstructor;

/** Billing records, one per project; keeps Project.billingStatus in sync */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class BillingService {

    private final BillingRecordRepository billingRecordRepository;
    private final ProjectRepository projectRepository;
    private final ActivityRepository activityRepository;
    private final CurrentUser currentUser;
    private final ApplicationEventPublisher events;

    public Page<BillingRecordResponse> list(BillingStatus status, String q, Pageable pageable) {
        return billingRecordRepository.findAll(BillingRecordSpecs.matching(status, q), pageable)
                .map(BillingRecordMapper::toResponse);
    }

    public BillingCountsResponse counts(String q) {
        long ongoing = billingRecordRepository.count(BillingRecordSpecs.matching(BillingStatus.ongoing, q));
        long invoicing = billingRecordRepository.count(BillingRecordSpecs.matching(BillingStatus.invoicing, q));
        long done = billingRecordRepository.count(BillingRecordSpecs.matching(BillingStatus.collection_done, q));
        return new BillingCountsResponse(ongoing + invoicing + done, ongoing, invoicing, done);
    }

    // Active projects that don't have a billing record yet
    public List<BillableProjectResponse> billableProjects() {
        return projectRepository.findActiveWithoutBillingRecord().stream()
                .map(p -> new BillableProjectResponse(p.getId(), p.getProjectCode(), p.getDescription()))
                .toList();
    }

    public BillingRecordResponse get(Integer id) {
        return BillingRecordMapper.toResponse(findOrThrow(id));
    }

    // Empty when the project has no billing record yet
    public Optional<BillingRecordResponse> getForProject(Integer projectId) {
        if (!projectRepository.existsById(projectId)) {
            throw new ResourceNotFoundException("Project", projectId);
        }
        return billingRecordRepository.findByProjectId(projectId).map(BillingRecordMapper::toResponse);
    }

    @Transactional
    public BillingRecordResponse create(BillingRecordRequest req) {
        User admin = currentUser.requireAdmin();
        if (req.projectId() == null) {
            throw new BadRequestException("projectId is required");
        }
        Project project = projectRepository.findById(req.projectId())
                .orElseThrow(() -> new ResourceNotFoundException("Project", req.projectId()));
        requireNotArchived(project);
        if (billingRecordRepository.existsByProjectId(project.getId())) {
            throw new ConflictException(project.getProjectCode() + " already has a billing record");
        }

        String invoiceNo = blankToNull(req.invoiceNo());
        requireUniqueInvoiceNo(invoiceNo);

        BillingRecord record = new BillingRecord();
        record.setProject(project);
        record.setInvoiceNo(invoiceNo);
        record.setInvoiceDate(req.invoiceDate());
        record.setCollectedDate(req.collectedDate());
        record.setStatus(req.status());
        BillingRecord saved = billingRecordRepository.saveAndFlush(record);

        activityRepository.save(new Activity(project, admin, "billing", null, "record added"));
        syncProjectStatus(project, req.status(), admin);
        return BillingRecordMapper.toResponse(saved);
    }

    // PUT: replaces every field with what the dialog sends
    @Transactional
    public BillingRecordResponse update(Integer id, BillingRecordRequest req) {
        User admin = currentUser.requireAdmin();
        BillingRecord record = findOrThrow(id);
        Project project = record.getProject();
        requireNotArchived(project);

        String invoiceNo = blankToNull(req.invoiceNo());
        if (!Objects.equals(invoiceNo, record.getInvoiceNo())) {
            requireUniqueInvoiceNo(invoiceNo);
            log(project, admin, "invoice_no", record.getInvoiceNo(), invoiceNo);
            record.setInvoiceNo(invoiceNo);
            record.setOverdueNotifiedAt(null);      // a different invoice gets its own 30-day reminder
        }
        if (!Objects.equals(req.invoiceDate(), record.getInvoiceDate())) {
            log(project, admin, "invoice_date", record.getInvoiceDate(), req.invoiceDate());
            record.setInvoiceDate(req.invoiceDate());
            record.setOverdueNotifiedAt(null);
        }
        if (!Objects.equals(req.collectedDate(), record.getCollectedDate())) {
            log(project, admin, "collected_date", record.getCollectedDate(), req.collectedDate());
            record.setCollectedDate(req.collectedDate());
        }
        record.setStatus(req.status());
        syncProjectStatus(project, req.status(), admin);

        // flush now so @UpdateTimestamp fills updatedAt before we build the response
        return BillingRecordMapper.toResponse(billingRecordRepository.saveAndFlush(record));
    }

    // "Remove record": the project goes back to ongoing
    @Transactional
    public void delete(Integer id) {
        User admin = currentUser.requireAdmin();
        BillingRecord record = findOrThrow(id);
        Project project = record.getProject();
        requireNotArchived(project);

        activityRepository.save(new Activity(project, admin, "billing", "record removed", null));
        billingRecordRepository.delete(record);
        syncProjectStatus(project, BillingStatus.ongoing, admin);
    }

    // Syncs billing status and Status to client onto the project
    private void syncProjectStatus(Project project, BillingStatus status, User admin) {
        StatusToClient client = project.getStatusToClient();
        if (status != BillingStatus.ongoing && client == StatusToClient.approved) {
            setStatusToClient(project, StatusToClient.invoicing, admin);
        } else if (status == BillingStatus.ongoing && client == StatusToClient.invoicing) {
            setStatusToClient(project, StatusToClient.approved, admin);
        }

        BillingStatus old = project.getBillingStatus();
        if (old == status) {
            return;
        }
        log(project, admin, "billing_status", old, status);
        project.setBillingStatus(status);

        if (status == BillingStatus.invoicing) {
            events.publishEvent(new ProjectEvent(project.getId(), NotificationType.invoicing,
                    project.getProjectCode() + " moved to invoicing by " + admin.getFullName() + ".", admin.getId()));
        }
    }

    private void setStatusToClient(Project project, StatusToClient status, User admin) {
        log(project, admin, "status_to_client", project.getStatusToClient(), status);
        project.setStatusToClient(status);
        project.setStatusUpdatedAt(LocalDateTime.now());
    }

    private void log(Project project, User admin, String field, Object oldValue, Object newValue) {
        activityRepository.save(new Activity(project, admin, field,
                Objects.toString(oldValue, null), Objects.toString(newValue, null)));
    }

    private void requireUniqueInvoiceNo(String invoiceNo) {
        if (invoiceNo != null && billingRecordRepository.existsByInvoiceNo(invoiceNo)) {
            throw new ConflictException("Invoice number already exists: " + invoiceNo);
        }
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    private BillingRecord findOrThrow(Integer id) {
        return billingRecordRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Billing record", id));
    }

    private void requireNotArchived(Project project) {
        if (project.isArchived()) {
            throw new ConflictException("Project " + project.getProjectCode() + " is archived. Restore it first.");
        }
    }
}
