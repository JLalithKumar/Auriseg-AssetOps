# Phase 10 · Integration review

Reviewed 14 December 2026 against the Auriseg Development Engineer case study. This is a local verification record. Submission and the employer's live review are separate milestones.

## Requirements and evidence

| Requirement | Verification | Evidence |
| --- | --- | --- |
| Register, sign in, edit own profile and log out | Browser registration, name update, sign-out, protected-page redirect and repeat sign-in | [Employee test](../frontend/e2e/employee.spec.ts) |
| Dashboard statistics | Compared inventory total, ticket total, open, in-progress and resolved counts against SQL. Backend tests cover role scope. | [Admin](screenshots/admin-dashboard.png), [employee](screenshots/employee-dashboard.png), [technician](screenshots/technician-dashboard.png) |
| Search and filter assets, open details | Combined serial search, category and status filters before opening the matching device | [Inventory](screenshots/asset-inventory.png), [detail](screenshots/asset-detail.png) |
| Maintenance form validation | Blank title and whitespace description trigger two inline messages. Focus moves to the first invalid control. | [Form](screenshots/request-validation.png) |
| Manage assets and categories | Admin creates, reads, edits and removes temporary data. Database tests cover blocked deletes and duplicates. | [Inventory API](06-inventory.md) |
| Review and assign requests | Admin searches the open queue, assigns and reassigns the same request | [Queue](screenshots/ticket-queue.png), [assignment](screenshots/ticket-assignment.png) |
| Technician work | Assigned technician starts work, records a progress note and resolves the issue | [Technician update](screenshots/technician-update.png) |
| Five stages and audit history | Employee sees closure and both final notes. The browser test queries PostgreSQL and checks the ordered statuses for the same ticket. | [Timeline](screenshots/ticket-history.png), [handoff test](../frontend/e2e/handoff.spec.ts) |
| Permissions, REST validation, errors and transactions | Backend suite exercises role checks, ownership, errors, foreign keys, stale writes and competing assignments | [Backend tests](../backend/src/test/java/com/assetops) |
| Relational model | Six application tables, migrations, key relationships and indexes | [ER diagram and schema](DATABASE.md) |
| Setup and API reference | README and API walkthroughs cover account, inventory, tickets and statistics | [Setup](../README.md), [accounts](05-authentication.md), [inventory](06-inventory.md), [tickets](07-tickets.md), [stats](09-dashboards.md) |

## Changes and learning points

In [Workspace.tsx](../frontend/src/features/Workspace.tsx), React Hook Form rejects whitespace-only input before sending a request. Each error has an ID linked to its field through aria-describedby. The backend still validates the DTO because callers can send JSON directly.

The ticket list includes priority in the URL, backend request and query cache key. Omitting it from the cache key could display results for the wrong filter. Opening a ticket preserves the previous search string in router state. The Tickets link restores that list. A direct visit falls back to the unfiltered queue.

The handoff test starts from the admin queue. It searches using the same controls as a reviewer, then checks the link for the newly created ticket. There are five distinct stages and seven history rows in this example. Reassignment and a standalone note each add an event without changing the stage.

## Repeat the checks

Use a local development database, the demo profile and Vite. Follow [Phase 9](09-dashboards.md) first. Keep the application running while testing. Run these commands in PowerShell from the project root.

```powershell
Set-Location backend
.\mvnw.cmd test
Set-Location ../frontend
npm.cmd run lint
npm.cmd run build
npm.cmd run test:e2e
$env:MOBILE_TEST='1'
npm.cmd run test:e2e
Remove-Item Env:MOBILE_TEST
```

The Maven wrapper launches the backend suite, which needs PostgreSQL. Oxlint reviews source and the build compiles TypeScript and bundles the application. The browser tests need Chrome. Confirm that both scenarios ran, as the role handoff skips when .env.demo is absent. The mobile flag exercises narrow Chrome viewports, not physical phones. The tests remove their own temporary records. For the live review, create a fresh ticket and run the [SQL inspection commands](07-tickets.md) before ending the demo.

## Local results and remaining checks

- 23 backend tests passed. Lint and production build passed. Both Chrome scenarios passed on desktop and at mobile widths.
- PostgreSQL 17.12 ran on port 55432 in a separate local cluster. For that setup the tests used POSTGRES_PORT=55432 and the backend test pool was limited to three connections. The standard Compose configuration validated. Docker startup, volume persistence after restart and the full fresh-checkout installation still need verification.
- The repository contains screenshots, setup instructions, API walkthroughs, migrations and the ER diagram. Remaining delivery work includes the short video, publishing commits to GitHub, confirming reviewer access, preparing for questions and sending the submission.
