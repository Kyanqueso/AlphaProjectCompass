-- Times saved before this were UTC; the app now uses Manila time (UTC+8)

update activity set
    created_at = created_at + interval '8 hours';

update billing_records set
    created_at = created_at + interval '8 hours',
    overdue_notified_at = overdue_notified_at + interval '8 hours',
    updated_at = updated_at + interval '8 hours';

update invites set
    accepted_at = accepted_at + interval '8 hours',
    expires_at = expires_at + interval '8 hours';

update notification_settings set
    updated_at = updated_at + interval '8 hours';

update notifications set
    created_at = created_at + interval '8 hours',
    emailed_at = emailed_at + interval '8 hours',
    read_at = read_at + interval '8 hours';

update projects set
    archived_at = archived_at + interval '8 hours',
    created_at = created_at + interval '8 hours',
    status_updated_at = status_updated_at + interval '8 hours',
    updated_at = updated_at + interval '8 hours';

update submission_rounds set
    decided_at = decided_at + interval '8 hours',
    submitted_at = submitted_at + interval '8 hours';

update users set
    created_at = created_at + interval '8 hours',
    removed_at = removed_at + interval '8 hours';
