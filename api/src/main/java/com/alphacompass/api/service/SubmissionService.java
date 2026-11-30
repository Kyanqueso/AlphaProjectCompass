package com.alphacompass.api.service;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.alphacompass.api.dto.submission.DecisionRequest;
import com.alphacompass.api.dto.submission.SubmissionRoundResponse;
import com.alphacompass.api.entity.Activity;
import com.alphacompass.api.entity.Notification.NotificationType;
import com.alphacompass.api.entity.Project;
import com.alphacompass.api.entity.Project.StatusToClient;
import com.alphacompass.api.entity.Project.WorkUpdate;
import com.alphacompass.api.entity.SubmissionRound;
import com.alphacompass.api.entity.SubmissionRound.Decision;
import com.alphacompass.api.entity.User;
import com.alphacompass.api.event.ProjectEvent;
import com.alphacompass.api.exception.BadRequestException;
import com.alphacompass.api.exception.ConflictException;
import com.alphacompass.api.exception.ResourceNotFoundException;
import com.alphacompass.api.mapper.SubmissionRoundMapper;
import com.alphacompass.api.repository.ActivityRepository;
import com.alphacompass.api.repository.ProjectRepository;
import com.alphacompass.api.repository.SubmissionRoundRepository;
import com.alphacompass.api.security.CurrentUser;

import lombok.RequiredArgsConstructor;

/** Submission rounds set Status to client; a disapproval also resets Work updates to Pending */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class SubmissionService {

    private final SubmissionRoundRepository roundRepository;
    private final ProjectRepository projectRepository;
    private final ActivityRepository activityRepository;
    private final CurrentUser currentUser;
    private final ApplicationEventPublisher events;

    public List<SubmissionRoundResponse> list(Integer projectId) {
        findProject(projectId);     // 404 if the project doesn't exist
        return roundRepository.findByProjectIdOrderByRoundNoAsc(projectId).stream()
                .map(SubmissionRoundMapper::toResponse)
                .toList();
    }

    // Starts a new round: round_no = latest + 1, decision = awaiting
    @Transactional
    public SubmissionRoundResponse submit(Integer projectId) {
        User admin = currentUser.requireAdmin();
        Project project = findProject(projectId);
        requireNotArchived(project);

        Optional<SubmissionRound> latest = roundRepository.findTopByProjectIdOrderByRoundNoDesc(projectId);
        if (latest.isPresent() && latest.get().getDecision() == Decision.awaiting) {
            throw new ConflictException("Round " + latest.get().getRoundNo() + " is still awaiting a decision");
        }

        SubmissionRound round = new SubmissionRound();
        round.setProject(project);
        round.setRoundNo(latest.map(r -> r.getRoundNo() + 1).orElse(1));
        round.setSubmittedAt(LocalDateTime.now());
        round.setSubmittedBy(admin);
        round.setDecision(Decision.awaiting);
        SubmissionRound saved = roundRepository.save(round);

        activityRepository.save(new Activity(project, admin, "submission", null, "round " + saved.getRoundNo()));
        setStatusToClient(project, StatusToClient.submitted, admin);
        events.publishEvent(new ProjectEvent(projectId, NotificationType.submitted,
                project.getProjectCode() + " was submitted to the client by " + admin.getFullName() + ".", admin.getId()));
        return SubmissionRoundMapper.toResponse(saved);
    }

    // Records the client's answer (approved / disapproved) on an awaiting round
    @Transactional
    public SubmissionRoundResponse decide(Integer projectId, Integer roundId, DecisionRequest req) {
        User admin = currentUser.requireAdmin();
        if (req.decision() == Decision.awaiting) {
            throw new BadRequestException("Decision must be approved or disapproved");
        }

        SubmissionRound round = roundRepository.findById(roundId)
                .filter(r -> r.getProject().getId().equals(projectId))
                .orElseThrow(() -> new ResourceNotFoundException("Submission round", roundId));
        if (round.getDecision() != Decision.awaiting) {
            throw new ConflictException("Round " + round.getRoundNo() + " was already " + round.getDecision());
        }
        Project project = round.getProject();
        requireNotArchived(project);

        round.setDecision(req.decision());
        round.setDecidedAt(LocalDateTime.now());
        round.setClientNote(req.clientNote());
        activityRepository.save(new Activity(project, admin, "round_" + round.getRoundNo() + "_decision",
                Decision.awaiting.name(), req.decision().name()));

        NotificationType type;
        if (req.decision() == Decision.approved) {
            type = NotificationType.approved;
            setStatusToClient(project, StatusToClient.approved, admin);
        } else {
            type = NotificationType.disapproved;
            setStatusToClient(project, StatusToClient.disapproved, admin);
            if (project.getWorkUpdate() != WorkUpdate.pending) {
                activityRepository.save(new Activity(project, admin, "work_update",
                        project.getWorkUpdate() == null ? null : project.getWorkUpdate().name(),
                        WorkUpdate.pending.name()));
                project.setWorkUpdate(WorkUpdate.pending);
            }
        }

        String message = req.decision() == Decision.approved
                ? project.getProjectCode() + " was approved by the client and is ready to invoice."
                : project.getProjectCode() + " was disapproved by the client. Work updates reset to Pending.";
        events.publishEvent(new ProjectEvent(projectId, type, message, admin.getId()));
        return SubmissionRoundMapper.toResponse(round);
    }

    // Undo approval: the latest round goes back to awaiting, only before invoicing
    @Transactional
    public SubmissionRoundResponse undoApproval(Integer projectId, Integer roundId) {
        User admin = currentUser.requireAdmin();
        SubmissionRound round = roundRepository.findById(roundId)
                .filter(r -> r.getProject().getId().equals(projectId))
                .orElseThrow(() -> new ResourceNotFoundException("Submission round", roundId));
        Project project = round.getProject();
        requireNotArchived(project);

        SubmissionRound latest = roundRepository.findTopByProjectIdOrderByRoundNoDesc(projectId).orElseThrow();
        if (!latest.getId().equals(round.getId())) {
            throw new ConflictException("Only the latest round's approval can be undone");
        }
        if (round.getDecision() != Decision.approved) {
            throw new ConflictException("Round " + round.getRoundNo() + " isn't approved");
        }
        if (project.getBillingStatus() != Project.BillingStatus.ongoing) {
            throw new ConflictException(project.getProjectCode() + " is already invoiced. Remove its billing record first.");
        }

        round.setDecision(Decision.awaiting);
        round.setDecidedAt(null);
        round.setClientNote(null);
        activityRepository.save(new Activity(project, admin, "round_" + round.getRoundNo() + "_decision",
                Decision.approved.name(), Decision.awaiting.name()));
        setStatusToClient(project, StatusToClient.submitted, admin);
        return SubmissionRoundMapper.toResponse(round);
    }

    private void setStatusToClient(Project project, StatusToClient status, User admin) {
        if (project.getStatusToClient() == status) {
            return;
        }
        activityRepository.save(new Activity(project, admin, "status_to_client",
                project.getStatusToClient() == null ? null : project.getStatusToClient().name(),
                status.name()));
        project.setStatusToClient(status);
        project.setStatusUpdatedAt(LocalDateTime.now());
    }

    private Project findProject(Integer id) {
        return projectRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Project", id));
    }

    private void requireNotArchived(Project project) {
        if (project.isArchived()) {
            throw new ConflictException("Project " + project.getProjectCode() + " is archived. Restore it first.");
        }
    }
}
