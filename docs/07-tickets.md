# Phase 7 · Maintenance requests

## Rehearse the workflow

Use the [authentication guide](05-authentication.md) for login and CSRF. Keep separate sessions for each role. These examples use the /api/v1 prefix, a sample asset ID of 3 and technician ID of 7. Substitute real IDs from GET /assets and GET /users/technicians. The latter is admin-only and supports q, page and size. Tests supply temporary accounts. Manual demonstration accounts still need provisioning.

The initial request returns HTTP 201. Each successful write returns the updated details. Take the ID and version from data.ticket. Use the latest returned version on every subsequent write. The examples assume no intervening activity.

| Actor | Method and path | JSON body |
| --- | --- | --- |
| Employee | POST /tickets | {"assetId":3,"title":"Display flickers","description":"Occurs on battery power","priority":"HIGH"} |
| Admin | POST /tickets/{id}/assign | {"technicianId":7,"version":0} |
| Technician | PATCH /tickets/{id}/status | {"status":"IN_PROGRESS","version":1} |
| Technician | POST /tickets/{id}/notes | {"notes":"Reproduced on battery","version":2} |
| Technician | PATCH /tickets/{id}/status | {"status":"RESOLVED","notes":"Replaced cable and retested","version":3} |
| Admin | PATCH /tickets/{id}/status | {"status":"CLOSED","notes":"Verified with employee","version":4} |

GET /tickets/{id} returns the ticket, description, location, current technician and ordered history. Each event identifies the actor, time, previous and new states and notes. A standalone note keeps the current status. GET /tickets?status=IN_PROGRESS&priority=HIGH&q=display&page=0&size=20 searches titles, asset names and serial numbers. Results are ordered by latest activity. The default page size is 20 and the maximum is 100.

## Understand the implementation

1. TicketController validates JSON. The authenticated principal supplies the actor. The create request cannot choose a reporter or initial status.
2. TicketService loads the role. Employees see only their requests. Technicians see only active assignments. Admins see all tickets. Both the listing query and individual detail check enforce access.
3. An employee can report an active or maintenance asset. Retired assets are excluded. Assignment requires an admin and a technician account. To reassign, call the same assignment endpoint with a different technician and the latest version. The old row ends before the new row is inserted. In-progress work stays in progress.
4. Only the current technician can add notes while assigned or in progress. The technician must start work before resolving. Admin closure ends the assignment. The previous technician loses access, while the employee and admin retain the audit trail. Admin closure is a project decision because the brief leaves the closing role open.
5. Each write runs inside a transaction. The assignment, ticket and history must succeed together. The database still prevents two active assignments for the same ticket. A missing record returns 404. Access violations return 403. Stale versions, invalid transitions and duplicate assignments return 409. Refresh the details before deciding whether to resubmit.
6. The repository locks the ticket row for writes. A second writer waits, then checks the version. Flyway V2 adds updated_at so notes and reassignment also change the ticket entity and advance its JPA version. The original migration remains unchanged.

## Verify in PostgreSQL

Run docker compose exec db psql -U assetops_local -d assetops from the project root. Inside psql replace 42 with the ID returned by the API.

```sql
\set ticket_id 42
SELECT id, status, version, updated_at FROM tickets WHERE id = :ticket_id;
SELECT technician_id, assigned_by, assigned_at, ended_at
FROM assignments WHERE ticket_id = :ticket_id ORDER BY id;
SELECT changed_by, old_status, new_status, notes, created_at
FROM ticket_history WHERE ticket_id = :ticket_id ORDER BY created_at, id;
```

Compare the event sequence and actor IDs with the detail response. After closure every assignment should have an end time.

## Automated checks

From backend run the following in PowerShell with the development database available.

```powershell
.\mvnw.cmd "-Dtest=TicketWorkflowTests,AssignmentRaceTests" test
.\mvnw.cmd test
```

The first command selects the new tests. The second runs the whole suite. The workflow test uses five separate authenticated sessions and checks the SQL rows before rollback. The race test needs committed data visible to two worker threads. It creates uniquely named fixtures and removes them after the race.

**Interview exercise** — Explain how an assignment can change without a status change. Why would a version check be necessary when the database already prevents duplicate active assignments?
