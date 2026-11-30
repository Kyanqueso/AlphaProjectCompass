package com.alphacompass.api.service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.function.Function;
import java.util.function.Predicate;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.alphacompass.api.dto.dashboard.DashboardResponse;
import com.alphacompass.api.dto.dashboard.DashboardResponse.Bucket;
import com.alphacompass.api.dto.dashboard.DashboardResponse.FollowUpItem;
import com.alphacompass.api.dto.dashboard.DashboardResponse.Kpis;
import com.alphacompass.api.dto.dashboard.DashboardResponse.ScheduleItem;
import com.alphacompass.api.dto.project.ProjectFilter;
import com.alphacompass.api.dto.project.ProjectTab;
import com.alphacompass.api.entity.Project;
import com.alphacompass.api.entity.Project.BillingStatus;
import com.alphacompass.api.entity.Project.StatusToClient;
import com.alphacompass.api.entity.Project.WorkStatus;
import com.alphacompass.api.repository.ProjectRepository;
import com.alphacompass.api.repository.ProjectSpecs;

import lombok.RequiredArgsConstructor;

/** Dashboard numbers, counted in Java from the active projects */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class DashboardService {

    private static final int MAX_ITEMS = 5;

    private final ProjectRepository projectRepository;

    @Value("${app.schedule-days:14}")
    private int scheduleDays;

    @Value("${app.worth-a-look-days:30}")
    private int worthALookDays;

    public DashboardResponse get() {
        List<Project> active = projectRepository.findAll(ProjectSpecs.matching(ProjectTab.active, ProjectFilter.none()));

        Kpis kpis = new Kpis(
                count(active, p -> p.getWorkStatus() == WorkStatus.ongoing),
                count(active, p -> p.getStatusToClient() == StatusToClient.submitted),
                count(active, p -> p.getStatusToClient() == StatusToClient.approved),
                count(active, p -> p.getStatusToClient() == StatusToClient.disapproved));

        return new DashboardResponse(
                active.size(),
                kpis,
                schedule(active),
                worthALook(active),
                buckets(active, WorkStatus.values(), Project::getWorkStatus),
                buckets(active, Project.Category.values(), Project::getCategory));
    }

    // Start and completion dates from today through the next N days, soonest first
    private List<ScheduleItem> schedule(List<Project> projects) {
        LocalDate today = LocalDate.now();
        LocalDate last = today.plusDays(scheduleDays);

        List<ScheduleItem> items = new ArrayList<>();
        for (Project p : projects) {
            if (inRange(p.getStartDate(), today, last)) {
                items.add(new ScheduleItem(p.getId(), p.getProjectCode(), p.getDescription(),
                        p.getStartDate(), ScheduleItem.Kind.start));
            }
            if (inRange(p.getCompletionDate(), today, last)) {
                items.add(new ScheduleItem(p.getId(), p.getProjectCode(), p.getDescription(),
                        p.getCompletionDate(), ScheduleItem.Kind.completion));
            }
        }
        return items.stream()
                .sorted(Comparator.comparing(ScheduleItem::date))
                .limit(MAX_ITEMS)
                .toList();
    }

    // No status update in N+ days (or since creation), billing not finished. Longest-waiting first.
    private List<FollowUpItem> worthALook(List<Project> projects) {
        LocalDateTime now = LocalDateTime.now();
        LocalDateTime cutoff = now.minusDays(worthALookDays);

        return projects.stream()
                .filter(p -> p.getBillingStatus() != BillingStatus.collection_done)
                .filter(p -> lastStatusUpdate(p) != null && !lastStatusUpdate(p).isAfter(cutoff))
                .sorted(Comparator.comparing(this::lastStatusUpdate))
                .limit(MAX_ITEMS)
                .map(p -> new FollowUpItem(p.getId(), p.getProjectCode(), p.getDescription(),
                        lastStatusUpdate(p), ChronoUnit.DAYS.between(lastStatusUpdate(p), now)))
                .toList();
    }

    private LocalDateTime lastStatusUpdate(Project p) {
        return p.getStatusUpdatedAt() != null ? p.getStatusUpdatedAt() : p.getCreatedAt();
    }

    // One bucket per enum value, in enum order, zeros included (so chart bars don't jump around)
    private <E extends Enum<E>> List<Bucket> buckets(List<Project> projects, E[] values, Function<Project, E> field) {
        return Arrays.stream(values)
                .map(v -> new Bucket(v.name(), count(projects, p -> Objects.equals(field.apply(p), v))))
                .toList();
    }

    private static long count(List<Project> projects, Predicate<Project> test) {
        return projects.stream().filter(test).count();
    }

    private static boolean inRange(LocalDate date, LocalDate from, LocalDate to) {
        return date != null && !date.isBefore(from) && !date.isAfter(to);
    }
}
