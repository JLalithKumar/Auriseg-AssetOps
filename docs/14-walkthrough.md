# Phase 14 · Technical walkthrough

## A five-minute live review

| Time | Demonstrate | Explain |
| --- | --- | --- |
| 0–1 min | Register an employee. Search for AO-1001 and report a charging fault. Note the new ID. | The asset identifies the equipment. The authenticated account identifies the reporter. |
| 1–2 min | Sign out, sign in as admin and assign Karthik. | The ticket changes from OPEN to ASSIGNED. A new assignment records who made the decision. |
| 2–3 min | As Karthik, start work, add a diagnostic note and resolve the fault. | The note adds a history row while the ticket remains IN_PROGRESS. |
| 3–4 min | As admin, verify the repair and close. Return to the employee timeline. | Administrator closure is a design choice that gives a second person responsibility for confirming the fix. |
| 4–5 min | Run the query below. Match the ID, names, statuses and times to the screen. | Six events describe five stages in this run. Closing ends the assignment and preserves its record. |

Use the [README accounts](../README.md) and separate browser profiles or sign out between roles. Ordinary tabs share a session. Keep the local password file off screen. The [captioned example](13-demo.md) used temporary records, so use your own ticket number.

## Trace the first write

1. Open [RequestForm](../frontend/src/features/Workspace.tsx). Try an empty submission and then a valid one. In the browser Network panel, look for POST /api/v1/tickets. The body contains assetId, title, description and priority. Avoid displaying cookie or token values.
2. The [API client](../frontend/src/lib/api.ts) prefixes the path with /api/v1 and obtains a CSRF token for the write. The session tells Spring who is signed in. The token helps prevent another site from submitting a request using that session.
3. [TicketController.create](../backend/src/main/java/com/assetops/ticket/TicketController.java) validates the body and passes the authenticated principal's name to the service. The reporter cannot be selected through this form.
4. [TicketService.create](../backend/src/main/java/com/assetops/ticket/TicketService.java) checks the employee role, finds the asset and rejects retired equipment. It saves the ticket and its opening event in one transaction. A runtime failure saving history rolls back both writes.
5. Find HTTP 201 and data.ticket.id in the response. Compare the ID with the detail page. Use the latest data.ticket.version for each subsequent change. See the [request examples](07-tickets.md).

## Prove the result in PostgreSQL

For the Docker Compose database, run this from the repository root in PowerShell. Use the database your running API connects to. If you launched a separate PostgreSQL instance, run the [SQL file](trace-ticket.sql) with psql against that instance instead.

```powershell
$ticketId = [long](Read-Host 'Ticket number')
Get-Content -Raw docs/trace-ticket.sql | docker compose exec -T db sh -c 'psql -X -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 -v ticket_id="$1"' sh $ticketId
```

PowerShell reads the SQL file and pipes it to the db service. The -T flag allows piped input. The container shell gets the configured database user and name from its environment and passes the numeric ID to psql. The script uses one read-only, repeatable-read transaction so all three queries see the same snapshot.

- The first result follows the foreign keys from the ticket to the reporter, asset and category.
- The second shows assignment periods. A blank end time means active. A resolved ticket still has an active technician until closure.
- The third shows one row per event. Compare its last status with the first result. Separate queries avoid multiplying rows when a ticket has several assignments and several events.

If all three results are empty, check the ID and database connection first. If the script shows five events instead of six, check whether you added a separate note or included it with resolution.

## Questions to practise without notes

**Why Spring Boot, React and PostgreSQL?** The main challenge is coordinating permissions and related writes. Spring Security supplies session handling, and Spring transactions group the writes. React with TypeScript supports different workspaces using shared views and typed responses. PostgreSQL enforces relationships and uniqueness. Express could also implement this workflow. Spring provided a consistent structure for validation, persistence and transactions at the cost of more framework setup.

**What happens when two admins assign the same ticket?** [TicketRepository](../backend/src/main/java/com/assetops/ticket/TicketRepository.java) requests a write lock. The second writer waits, then compares the version it submitted with the current row. A stale version returns 409. The [partial unique index](../backend/src/main/resources/db/migration/V1__assetops_schema.sql) also prevents two active assignments. During reassignment the service flushes the previous end time before inserting the replacement. See the [race test](../backend/src/test/java/com/assetops/AssignmentRaceTests.java).

**Can every technician view a ticket?** The service checks the active assignment. A previous technician loses access after reassignment. The reporter and administrator can still review the closed ticket. See the [workflow tests](../backend/src/test/java/com/assetops/TicketWorkflowTests.java).

**Why keep both current status and history?** The list can filter current status directly. History answers who changed what and when. Keeping both requires transactional updates. A same-status event can describe work or reassignment.

**Does the video prove Docker persistence?** No. It demonstrates the application and stored records. To verify persistence separately, compare the same ticket before and after a planned database restart in the local Docker setup. Keep the named volume.

**What would you change before deployment?** Disable demo seeding, provide deployment-managed secrets, configure HTTPS and secure cookies, and test backup restoration. If scaling across API instances, decide how they will share sessions. These are follow-up tasks.

## Self-check

Close the guide. Sketch the six tables, trace one request, explain what happens to a stale assignment, and predict the event count before running SQL. Use the [verification notes](11-verification.md) to distinguish tested behaviour from proposed deployment work.
