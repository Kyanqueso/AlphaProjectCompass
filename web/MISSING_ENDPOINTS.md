# Missing endpoints and backend gaps

What the UI needs that the Spring Boot API (`api/`) doesn't provide yet.
The mocks in `src/mocks/` copy the backend exactly, gaps included, so switching
`VITE_USE_MOCKS` off never changes behavior.

## Missing endpoints

None. Every route the UI calls exists under `/api/v1`.

## Backend gaps (the endpoint exists, but doesn't do everything the brief says yet)

| # | Gap | Brief section | What the UI does for now | Fix in the backend |
|---|-----|---------------|--------------------------|--------------------|
| 1 | Nothing creates `due_soon` ("Starting or due soon") notifications. | 4 › Email settings | The setting is shown; no such notifications appear. | A job like `/jobs/overdue-collections` that notifies about start dates coming up. |
| 2 | Notification emails aren't sent (invite emails are, by Neon). | 4 › Email settings | Email settings are saved; the bell shows everything. | Send through an email provider, using `NotificationSettings.wants(type)`. |
| 3 | Business rules 1 to 3 (dates, Completed, OK for billing) are checked in the UI only. | 5 | Enforced in the project form, the edit table and the billing dialog. | Validate them in `ProjectService` / `BillingService`. |

## Fixed since setup

- `POST /projects` now accepts Service report, COC/COW and Work updates. Status to client starts empty and is set by submissions and billing.
- The bell shows every notification; email settings only control email.
- `PATCH /projects/{id}` can empty fields (`"clear": ["completionDate", …]`), which the form needs (rule 2).
- Notification text uses labels and DD MMM YYYY dates.
