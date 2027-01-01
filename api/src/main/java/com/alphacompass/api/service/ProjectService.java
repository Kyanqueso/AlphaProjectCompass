package com.alphacompass.api.service;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.Year;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Consumer;
import java.util.stream.Collectors;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.alphacompass.api.dto.activity.ActivityResponse;
import com.alphacompass.api.dto.project.CreateProjectRequest;
import com.alphacompass.api.dto.project.ProjectCountsResponse;
import com.alphacompass.api.dto.project.ProjectFilter;
import com.alphacompass.api.dto.project.ProjectReferenceResponse;
import com.alphacompass.api.dto.project.ProjectReferenceResponse.SharedBy;
import com.alphacompass.api.dto.project.ProjectResponse;
import com.alphacompass.api.dto.project.ProjectTab;
import com.alphacompass.api.dto.project.UpdateProjectRequest;
import com.alphacompass.api.dto.project.UpdateProjectRequest.ClearableField;
import com.alphacompass.api.entity.Activity;
import com.alphacompass.api.entity.Notification.NotificationType;
import com.alphacompass.api.entity.Project;
import com.alphacompass.api.entity.Project.StatusToClient;
import com.alphacompass.api.entity.Project.WorkUpdate;
import com.alphacompass.api.entity.PurchaseOrder;
import com.alphacompass.api.entity.Quotation;
import com.alphacompass.api.entity.SubmissionRound.Decision;
import com.alphacompass.api.entity.User;
import com.alphacompass.api.event.ProjectEvent;
import com.alphacompass.api.exception.BadRequestException;
import com.alphacompass.api.exception.ConflictException;
import com.alphacompass.api.exception.ResourceNotFoundException;
import com.alphacompass.api.exception.StaleVersionException;
import com.alphacompass.api.mapper.ActivityMapper;
import com.alphacompass.api.mapper.ProjectMapper;
import com.alphacompass.api.repository.ActivityRepository;
import com.alphacompass.api.repository.BillingRecordRepository;
import com.alphacompass.api.repository.NotificationRepository;
import com.alphacompass.api.repository.ProjectRepository;
import com.alphacompass.api.repository.ProjectSpecs;
import com.alphacompass.api.repository.PurchaseOrderRepository;
import com.alphacompass.api.repository.QuotationRepository;
import com.alphacompass.api.repository.SubmissionRoundRepository;
import com.alphacompass.api.security.CurrentUser;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ProjectService {

    private final ProjectRepository projectRepository;
    private final QuotationRepository quotationRepository;
    private final PurchaseOrderRepository purchaseOrderRepository;
    private final ActivityRepository activityRepository;
    private final SubmissionRoundRepository roundRepository;
    private final BillingRecordRepository billingRecordRepository;
    private final NotificationRepository notificationRepository;
    private final CurrentUser currentUser;
    private final ApplicationEventPublisher events;

    public Page<ProjectResponse> list(ProjectTab tab, ProjectFilter filter, Pageable pageable) {
        Page<Project> page = projectRepository.findAll(ProjectSpecs.matching(tab, filter), pageable);
        return new PageImpl<>(toResponses(page.getContent()), page.getPageable(), page.getTotalElements());
    }

    // One count per tab, each with the same search/filters applied
    public ProjectCountsResponse counts(ProjectFilter filter) {
        return new ProjectCountsResponse(
                projectRepository.count(ProjectSpecs.matching(ProjectTab.active, filter)),
                projectRepository.count(ProjectSpecs.matching(ProjectTab.cancelled, filter)),
                projectRepository.count(ProjectSpecs.matching(ProjectTab.archive, filter)));
    }

    public ProjectResponse get(Integer id) {
        return toResponse(findOrThrow(id));
    }

    public Page<ActivityResponse> activity(Integer id, Pageable pageable) {
        findOrThrow(id);    // 404 if the project doesn't exist
        return activityRepository.findByProjectId(id, pageable).map(ActivityMapper::toResponse);
    }

    // Other projects on the same quotation, marked "po" when they share the PO too
    public List<ProjectReferenceResponse> references(Integer id) {
        Project p = findOrThrow(id);
        Integer poId = p.getPurchaseOrder() == null ? null : p.getPurchaseOrder().getId();

        return projectRepository.findByQuotationIdAndIdNotOrderByProjectCodeAsc(p.getQuotation().getId(), id).stream()
                .map(other -> {
                    boolean samePo = poId != null && other.getPurchaseOrder() != null
                            && poId.equals(other.getPurchaseOrder().getId());
                    return new ProjectReferenceResponse(other.getId(), other.getProjectCode(), other.getDescription(),
                            samePo ? SharedBy.po : SharedBy.quotation, other.isArchived());
                })
                .toList();
    }

    @Transactional
    public ProjectResponse create(CreateProjectRequest req) {
        User admin = currentUser.requireAdmin();
        Quotation quotation = findQuotation(req.quotationId());

        Project p = new Project();
        p.setProjectCode(nextProjectCode());
        p.setQuotation(quotation);
        p.setPurchaseOrder(req.poId() == null ? null : findPurchaseOrder(req.poId(), quotation));
        p.setCategory(req.category());
        p.setDescription(req.description());
        p.setPoDate(req.poDate());
        p.setContractAmount(twoDecimals(req.contractAmount()));
        p.setWorkStatus(req.workStatus());
        p.setStartDate(req.startDate());
        p.setCompletionDate(req.completionDate());
        p.setServiceReport(req.serviceReport());
        p.setCocCow(req.cocCow());
        p.setWorkUpdate(req.workUpdate());
        p.setStatusUpdatedAt(LocalDateTime.now());   // statusToClient starts empty: "Not submitted"
        p.setCreatedBy(admin);

        Project saved = projectRepository.save(p);
        activityRepository.save(new Activity(saved, admin, "project", null, "created"));
        return toResponse(saved);
    }

    // PATCH: only non-null fields change. Every change is written to the activity log.
    @Transactional
    public ProjectResponse update(Integer id, UpdateProjectRequest req) {
        User admin = currentUser.requireAdmin();
        Project p = findOrThrow(id);
        if (!Objects.equals(p.getVersion(), req.version())) {
            throw new StaleVersionException(
                    "Someone else just changed " + p.getProjectCode() + ". Showing the latest version.");
        }
        if (p.isArchived()) {
            throw new ConflictException("Archived projects can't be edited. Restore it first.");
        }

        List<Activity> log = new ArrayList<>();
        boolean wasOkForBilling = p.getWorkUpdate() == WorkUpdate.ok_for_billing;
        change(p, admin, log, "category", p.getCategory(), req.category(), p::setCategory);
        change(p, admin, log, "description", p.getDescription(), req.description(), p::setDescription);
        change(p, admin, log, "po_date", p.getPoDate(), req.poDate(), p::setPoDate);
        change(p, admin, log, "contract_amount", twoDecimals(p.getContractAmount()), twoDecimals(req.contractAmount()),
                p::setContractAmount);
        change(p, admin, log, "start_date", p.getStartDate(), req.startDate(), p::setStartDate);
        change(p, admin, log, "completion_date", p.getCompletionDate(), req.completionDate(), p::setCompletionDate);

        // Status changes reset the Worth a look clock (| so every change() runs)
        boolean workUpdated =
                change(p, admin, log, "work_update", p.getWorkUpdate(), req.workUpdate(), p::setWorkUpdate);
        boolean statusChanged = workUpdated
                | change(p, admin, log, "work_status", p.getWorkStatus(), req.workStatus(), p::setWorkStatus)
                | change(p, admin, log, "service_report", p.getServiceReport(), req.serviceReport(), p::setServiceReport)
                | change(p, admin, log, "coc_cow", p.getCocCow(), req.cocCow(), p::setCocCow);
        // Moving to another quotation drops the PO unless a new one from it is picked
        if (req.quotationId() != null && !req.quotationId().equals(p.getQuotation().getId())) {
            Quotation newQuotation = findQuotation(req.quotationId());
            log.add(new Activity(p, admin, "quotation", p.getQuotation().getQuotationNo(), newQuotation.getQuotationNo()));
            p.setQuotation(newQuotation);
            PurchaseOrder po = p.getPurchaseOrder();
            if (po != null && !po.getQuotation().getId().equals(newQuotation.getId()) && req.poId() == null) {
                log.add(new Activity(p, admin, "po", po.getPoNo(), null));
                p.setPurchaseOrder(null);
            }
        }

        // PO is a relation, so it's compared by id and logged by PO number
        PurchaseOrder currentPo = p.getPurchaseOrder();
        Integer currentPoId = currentPo == null ? null : currentPo.getId();
        if (req.poId() != null && !req.poId().equals(currentPoId)) {
            PurchaseOrder newPo = findPurchaseOrder(req.poId(), p.getQuotation());
            log.add(new Activity(p, admin, "po", currentPo == null ? null : currentPo.getPoNo(), newPo.getPoNo()));
            p.setPurchaseOrder(newPo);
        }

        // Fields the client asked to empty
        Set<ClearableField> clear = req.clear() == null ? Set.of() : req.clear();
        for (ClearableField field : clear) {
            statusChanged |= clearField(p, admin, log, field);
        }

        // Leaving OK for billing after approval means it has to be submitted again
        StatusToClient clientStatus = p.getStatusToClient();
        if (wasOkForBilling && p.getWorkUpdate() != WorkUpdate.ok_for_billing
                && (clientStatus == StatusToClient.approved || clientStatus == StatusToClient.invoicing)) {
            log.add(new Activity(p, admin, "status_to_client", clientStatus.name(), StatusToClient.back_to_work_update.name()));
            p.setStatusToClient(StatusToClient.back_to_work_update);
            statusChanged = true;
        }

        if (statusChanged) {
            p.setStatusUpdatedAt(LocalDateTime.now());
        }

        activityRepository.saveAll(log);

        if (workUpdated) {
            events.publishEvent(new ProjectEvent(p.getId(), NotificationType.work_updates,
                    p.getProjectCode() + " work updates set to " + p.getWorkUpdate().label() + " by " + admin.getFullName() + ".",
                    admin.getId()));
        }
        // flush now so @UpdateTimestamp/@Version are filled in before we build the response
        return toResponse(projectRepository.saveAndFlush(p));
    }

    @Transactional
    public ProjectResponse archive(Integer id) {
        User admin = currentUser.requireAdmin();
        Project p = findOrThrow(id);
        if (p.isArchived()) {
            throw new ConflictException("Project is already archived");
        }

        LocalDateTime now = LocalDateTime.now();
        p.setArchivedAt(now);
        activityRepository.save(new Activity(p, admin, "archived_at", null, now.toString()));
        events.publishEvent(new ProjectEvent(p.getId(), NotificationType.archived,
                p.getProjectCode() + " was archived by " + admin.getFullName() + ".", admin.getId()));
        return toResponse(projectRepository.saveAndFlush(p));
    }

    @Transactional
    public ProjectResponse restore(Integer id) {
        User admin = currentUser.requireAdmin();
        Project p = findOrThrow(id);
        if (!p.isArchived()) {
            throw new ConflictException("Project is not archived");
        }

        activityRepository.save(new Activity(p, admin, "archived_at", p.getArchivedAt().toString(), null));
        p.setArchivedAt(null);
        return toResponse(projectRepository.saveAndFlush(p));
    }

    // Permanent delete (archived only); notifications keep the project code
    @Transactional
    public void delete(Integer id) {
        currentUser.requireAdmin();
        Project p = findOrThrow(id);
        if (!p.isArchived()) {
            throw new ConflictException("Only archived projects can be deleted. Archive it first.");
        }

        // Children first, or the foreign keys would block deleting the project
        notificationRepository.detachProject(id);
        activityRepository.deleteByProjectId(id);
        roundRepository.deleteByProjectId(id);
        billingRecordRepository.deleteByProjectId(id);
        projectRepository.delete(p);
    }

    private ProjectResponse toResponse(Project p) {
        return toResponses(List.of(p)).get(0);
    }

    // Adds Rejected count and Shares PO to a whole page with two queries
    private List<ProjectResponse> toResponses(List<Project> projects) {
        if (projects.isEmpty()) {
            return List.of();
        }
        List<Integer> ids = projects.stream().map(Project::getId).toList();
        Map<Integer, Long> rejected = new HashMap<>();
        for (Object[] row : roundRepository.countByDecision(ids, Decision.disapproved)) {
            rejected.put((Integer) row[0], (Long) row[1]);
        }

        List<Integer> poIds = projects.stream()
                .map(Project::getPurchaseOrder).filter(Objects::nonNull)
                .map(PurchaseOrder::getId).distinct().toList();
        Map<Integer, List<Object[]>> projectsByPo = poIds.isEmpty() ? Map.of()
                : projectRepository.findCodesByPurchaseOrderIds(poIds).stream()
                        .collect(Collectors.groupingBy(row -> (Integer) row[0]));

        return projects.stream().map(p -> {
            String sharesPoWith = p.getPurchaseOrder() == null ? null
                    : projectsByPo.getOrDefault(p.getPurchaseOrder().getId(), List.of()).stream()
                            .filter(row -> !p.getId().equals(row[1]))
                            .map(row -> (String) row[2])
                            .findFirst().orElse(null);
            return ProjectMapper.toResponse(p, rejected.getOrDefault(p.getId(), 0L).intValue(), sharesPoWith);
        }).toList();
    }

    // Applies one field change if it's different, and records it. Returns true if it changed.
    private <T> boolean change(Project p, User actor, List<Activity> log,
                               String field, T oldValue, T newValue, Consumer<T> setter) {
        if (newValue == null || Objects.equals(oldValue, newValue)) {
            return false;
        }
        setter.accept(newValue);
        log.add(new Activity(p, actor, field, Objects.toString(oldValue, null), newValue.toString()));
        return true;
    }

    // 1500 and 1500.00 aren't equal as BigDecimals, so amounts always get two decimals
    private static BigDecimal twoDecimals(BigDecimal amount) {
        return amount == null ? null : amount.setScale(2);
    }

    // Empties a field and logs it; returns true for status fields
    private boolean clearField(Project p, User actor, List<Activity> log, ClearableField field) {
        Object oldValue = switch (field) {
            case poId -> p.getPurchaseOrder() == null ? null : p.getPurchaseOrder().getPoNo();
            case description -> p.getDescription();
            case poDate -> p.getPoDate();
            case contractAmount -> twoDecimals(p.getContractAmount());
            case workStatus -> p.getWorkStatus();
            case startDate -> p.getStartDate();
            case completionDate -> p.getCompletionDate();
            case serviceReport -> p.getServiceReport();
            case cocCow -> p.getCocCow();
            case workUpdate -> p.getWorkUpdate();
        };
        if (oldValue == null) {
            return false;
        }

        String logName = switch (field) {
            case poId -> "po";
            case description -> "description";
            case poDate -> "po_date";
            case contractAmount -> "contract_amount";
            case workStatus -> "work_status";
            case startDate -> "start_date";
            case completionDate -> "completion_date";
            case serviceReport -> "service_report";
            case cocCow -> "coc_cow";
            case workUpdate -> "work_update";
        };
        log.add(new Activity(p, actor, logName, oldValue.toString(), null));

        switch (field) {
            case poId -> p.setPurchaseOrder(null);
            case description -> p.setDescription(null);
            case poDate -> p.setPoDate(null);
            case contractAmount -> p.setContractAmount(null);
            case workStatus -> p.setWorkStatus(null);
            case startDate -> p.setStartDate(null);
            case completionDate -> p.setCompletionDate(null);
            case serviceReport -> p.setServiceReport(null);
            case cocCow -> p.setCocCow(null);
            case workUpdate -> p.setWorkUpdate(null);
        }
        return switch (field) {
            case workStatus, serviceReport, cocCow, workUpdate -> true;
            default -> false;
        };
    }

    // Next PRJ-YYYY-NNNN code, based on the highest existing one
    private String nextProjectCode() {
        String prefix = "PRJ-" + Year.now().getValue() + "-";
        int next = projectRepository.findTopByProjectCodeStartingWithOrderByProjectCodeDesc(prefix)
                .map(last -> Integer.parseInt(last.getProjectCode().substring(prefix.length())) + 1)
                .orElse(1);
        return prefix + String.format("%04d", next);
    }

    private Project findOrThrow(Integer id) {
        return projectRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Project", id));
    }

    private Quotation findQuotation(Integer id) {
        return quotationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Quotation", id));
    }

    // A project's PO must belong to the project's quotation
    private PurchaseOrder findPurchaseOrder(Integer poId, Quotation quotation) {
        PurchaseOrder po = purchaseOrderRepository.findById(poId)
                .orElseThrow(() -> new ResourceNotFoundException("Purchase order", poId));
        if (!po.getQuotation().getId().equals(quotation.getId())) {
            throw new BadRequestException("PO " + po.getPoNo() + " belongs to a different quotation");
        }
        return po;
    }
}
