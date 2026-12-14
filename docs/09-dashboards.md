# Phase 9 · Dashboards and the maintenance handoff

## Start a local demo

Use a development database. In PowerShell at the repository root run these commands if the application is stopped.

```powershell
.\Start-Database.ps1
.\Start-Demo.ps1
```

The database script starts PostgreSQL with Docker Compose. The demo launcher starts Spring Boot with its demo profile. On the first run it generates a random password in the ignored .env.demo file. The five sample accounts share this password for local rehearsal. Keep both .env and .env.demo private. A normal Spring Boot start does not create sample records. Once provisioned, they remain in that database. The demo seeder skips initialization when its admin account exists. Keep the password file paired with that database.

In a second terminal run the following from the repository root.

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run dev
```

Open http://127.0.0.1:5173. Use separate browser profiles for each role. Tabs in one profile share session cookies.

| Role | Sample account | Visible tickets |
| --- | --- | --- |
| Administrator | admin@assetops.test | All requests |
| Employee | employee@assetops.test | Own requests |
| Another employee | employee2@assetops.test | Own requests |
| Technician | tech@assetops.test | Active assignments |
| Second technician | tech2@assetops.test | Active assignments |

A fresh demo contains 20 devices, five categories and 18 example maintenance requests. Demo data is fictional. Use the email and password from your own checkout for the review. Avoid displaying the password in a recording.

## Rehearse the assessment

1. Register a new employee. Select Find an asset, search for AO-1001, filter by Laptop and open the device. Report a charging problem and note the ticket ID.
2. Sign in as admin. Open Review open tickets and select that ticket. Assign it to Meera Shah. Reassign it to Karthik Raj to show that the old assignment is retained.
3. Sign in as tech@assetops.test. Find the request under Assigned tickets, start work, add a diagnostic note and mark it resolved with a resolution note.
4. Refresh the admin view and close the ticket with a confirmation note. Refresh the employee view and inspect the timeline. Use the [database queries](07-tickets.md) to compare the history and both assignment records.
5. Demonstrate inventory administration with a temporary category and asset. Edit the location, then remove the temporary asset before deleting its category. Avoid deleting demo records used by tickets.

## Read the implementation

[DashboardController](../backend/src/main/java/com/assetops/dashboard/DashboardController.java) serves GET /api/v1/dashboard/stats. It obtains the authenticated user from Spring and selects the SQL scope on the server. User IDs are bound as query parameters. A technician who is reassigned away loses the ticket from both the queue and the dashboard.

The tickets and assets fields are grouped by status. Daily counts measure ticket creation over seven UTC calendar days for tickets currently in scope. The date series keeps days with zero tickets. The recurring field ranks up to four assets with at least two requests. Request counts can include several reports about one fault.

[Dashboard.tsx](../frontend/src/features/Dashboard.tsx) renders counts and charts. Select a metric or legend label to open a filtered list. The active dashboard refreshes every 30 seconds. [Management.tsx](../frontend/src/features/Management.tsx) sends CRUD requests and includes the current ticket version on assignment, note and status writes. A successful response updates the ticket cache. A stale write must be reviewed against refreshed data before trying again.

## Verification

Run the backend suite from backend with .\mvnw.cmd test. In frontend, with the demo profile and Vite running and Chrome installed, run the following commands.

```powershell
npm.cmd run lint
npm.cmd run build
npm.cmd run test:e2e
```

The employee test covers registration, ownership, search and profile changes. The [handoff test](../frontend/e2e/handoff.spec.ts) requires the demo accounts and skips when .env.demo is absent. It opens three independent browser sessions, checks administrator inventory operations and follows a ticket through closure. It compares the ordered status history with PostgreSQL before removing its temporary data. The screenshots capture the test run before cleanup. Rehearse with a fresh ticket ID.

During Phase 9 the Docker engine was inaccessible. Validation used a separate local PostgreSQL 17.12 cluster on port 55432, the existing migrations and the installed Maven. The test process limited each pool to three connections because the local cluster allowed 25 clients. The project default remains Docker on port 5432. The demo launcher and a fresh Docker checkout still need a separate clean-start check.

## Screenshots

[Admin dashboard](screenshots/admin-dashboard.png) · [Mobile admin](screenshots/admin-mobile.png) · [Employee dashboard](screenshots/employee-dashboard.png) · [Technician dashboard](screenshots/technician-dashboard.png) · [Closed ticket history](screenshots/ticket-history.png)

**Practice question** — Why would counting every assignment row inflate the technician dashboard after a reassignment? Trace the active assignment condition in the dashboard query and compare it with the history query.
