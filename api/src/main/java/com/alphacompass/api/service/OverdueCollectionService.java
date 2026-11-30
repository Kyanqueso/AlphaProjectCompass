package com.alphacompass.api.service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.alphacompass.api.entity.BillingRecord;
import com.alphacompass.api.entity.Notification.NotificationType;
import com.alphacompass.api.entity.Project;
import com.alphacompass.api.entity.Project.BillingStatus;
import com.alphacompass.api.event.ProjectEvent;
import com.alphacompass.api.repository.BillingRecordRepository;

import lombok.RequiredArgsConstructor;

/** Notifies once for each invoice still uncollected after N days (call via EventBridge in prod) */
@Service
@RequiredArgsConstructor
public class OverdueCollectionService {

    // The app shows dates as DD MMM YYYY (05 Nov 2026), notification text included
    private static final DateTimeFormatter DISPLAY_DATE = DateTimeFormatter.ofPattern("dd MMM yyyy", Locale.ENGLISH);

    private final BillingRecordRepository billingRecordRepository;
    private final ApplicationEventPublisher events;

    @Value("${app.collection-overdue-days:30}")
    private int overdueDays;

    // Returns how many invoices were notified (access is checked by JobController)
    @Transactional
    public int notifyOverdue() {
        LocalDate cutoff = LocalDate.now().minusDays(overdueDays);
        LocalDateTime now = LocalDateTime.now();
        List<BillingRecord> overdue = billingRecordRepository.findOverdueUncollected(cutoff, BillingStatus.collection_done);

        for (BillingRecord record : overdue) {
            Project project = record.getProject();
            events.publishEvent(new ProjectEvent(project.getId(), NotificationType.after30days,
                    project.getProjectCode() + " invoice " + record.getInvoiceNo() + " is still not collected, "
                            + overdueDays + "+ days after " + DISPLAY_DATE.format(record.getInvoiceDate()) + ".",
                    null));     // null actor = the system, so every user is notified
            record.setOverdueNotifiedAt(now);
        }
        return overdue.size();
    }
}
