package com.alphacompass.api.dto.dashboard;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

// Everything the dashboard shows, from active projects only
public record DashboardResponse(
        long totalActive,                   // 0 = empty account ("Welcome, <name>")
        Kpis kpis,
        List<ScheduleItem> schedule,        // next N days, max 5
        List<FollowUpItem> worthALook,      // no status update in 30+ days, max 5
        List<Bucket> workStatus,            // chart: one bar per work status
        List<Bucket> category               // chart: one bar per category
) {
    public record Kpis(long activeWork, long submitted, long approved, long disapproved) {}

    public record ScheduleItem(Integer projectId, String projectCode, String description,
                               LocalDate date, Kind kind) {
        public enum Kind { start, completion }
    }

    public record FollowUpItem(Integer projectId, String projectCode, String description,
                               LocalDateTime lastStatusUpdate, long daysSinceUpdate) {}

    // value = the enum value (e.g. "ongoing"); the frontend turns it into a label via enums.ts
    public record Bucket(String value, long count) {}
}
