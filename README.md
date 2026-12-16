# AssetOps

AssetOps tracks IT equipment and repairs. Employees report a fault against a device, administrators assign the work, and technicians record the fix. Everyone involved can follow the same ticket.

## Run locally

Use **two PowerShell windows** on Windows. Install Git, JDK 21 with `JAVA_HOME` set, Node.js 24 with npm, and Docker Desktop with Linux containers. Start Docker Desktop. The project includes the Maven wrapper and runs PostgreSQL 17 in Docker.

Keep ports `5432` (database), `8081` (API) and `5173` (web) available. The first run downloads images and dependencies.

### 1. Start the database and API

In the first window, clone the repository and start PostgreSQL. If you already have the project, run just the last command from the folder containing `compose.yaml`.

```powershell
git clone https://github.com/JLalithKumar/Auriseg-AssetOps.git
Set-Location Auriseg-AssetOps
.\Start-Database.ps1
```

After **Database checks passed**, start Spring Boot in the same window.

```powershell
.\Start-Demo.ps1
```

Leave it running. The [health check](http://127.0.0.1:8081/actuator/health) should show `UP`. On a fresh database the demo creates five users, five categories, 20 assets and 18 tickets.

### 2. Start the web app

Open the second window **in the cloned repository folder** and run these commands.

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run dev
```

### 3. Sign in

**[Open AssetOps in Chrome](http://127.0.0.1:5173/)**. Register a new employee or use the demo accounts below. Their shared password is generated in `.env.demo` in the repository root. Read it privately before sharing your screen.

| Role | Demo email | What to check |
| --- | --- | --- |
| Employee | `employee@assetops.test` | Find equipment, report a fault and track personal tickets |
| Administrator | `admin@assetops.test` | Manage inventory, categories and users, assign tickets and confirm closure |
| Technician | `tech@assetops.test` | Work on tickets assigned to Karthik Raj, add notes and resolve faults |

Sign out between roles or use separate browser profiles. Tabs in one profile share a session. Registration always creates an employee with the password you choose.

<details>
<summary>Stop, restart or troubleshoot the local app</summary>

- **Stop** — Press Ctrl+C in both windows. From the repository root, run `docker compose stop db`. The database volume keeps your records.
- **Restart** — Run both PowerShell scripts again from the root and `npm.cmd run dev` from `frontend`. Repeat `npm.cmd ci` if dependencies change.
- **Database unavailable** — Check Docker Desktop, then run `docker compose ps` and `docker compose logs db` from the root. If 5432 is busy, set a free `POSTGRES_PORT` in `.env` and restart both scripts.
- **Login fails** — Check that the API uses the demo profile. Keep the generated `.env` and `.env.demo` private and with the database volume. Editing either file does not reset stored passwords.

</details>

[Walkthrough](#review-a-maintenance-request) · [Screenshots](#screenshots) · [Architecture](#architecture) · [Database](#database) · [API](#api-reference) · [AWS](#aws-deployment)

## Review a maintenance request

Register an employee with a unique email and a password of at least 12 characters. Sign out, sign back in and edit your name in **Profile**. Keep the **ticket ID** from step 2 for the database check.

| Step | Signed in as | Action | Expected result |
| --- | --- | --- | --- |
| 1 | Employee | Choose **Find an asset**. Search `AO-1001` and filter by **Laptop** and **Active**. | The asset details identify the ThinkPad T14. |
| 2 | Employee | Choose **Report issue** and submit once with empty fields to see validation. Enter “Battery stops charging”, describe the fault and select **High**. Submit and note the ID. | Open |
| 3 | Administrator | In **All tickets**, filter by **High** and **Open**. Match the ID and assign **Karthik Raj**. | Assigned |
| 4 | Technician | Open **Assigned tickets**, select the ticket, choose **Start work** and add a progress note. | In Progress |
| 5 | Technician | Describe the repair and choose **Mark resolved**. | Resolved |
| 6 | Administrator | Review the repair, add a closure note and choose **Close ticket**. | Closed |

Return to **My tickets** as the employee. Compare **Activity history** with the [PostgreSQL records](#verify-the-same-ticket-in-postgresql). A progress note adds an event even when the status stays the same.

For an inventory check, use the administrator dashboard to review statistics and devices with repeat requests. Create a temporary category and asset, edit the asset, then delete the unused asset before deleting its category.

## Screenshots

| Administrator dashboard | Employee ticket history |
| --- | --- |
| ![Ticket counts, activity and equipment with repeat requests](docs/screenshots/admin-dashboard.png) | ![Ticket activity and status changes](docs/screenshots/ticket-history.png) |

<details>
<summary>More desktop screens and mobile layouts</summary>

![Administrator user directory](docs/screenshots/users.png)

| Employee dashboard | Inventory and asset search |
| --- | --- |
| ![Employee dashboard](docs/screenshots/employee-dashboard.png) | ![Inventory and asset search](docs/screenshots/asset-inventory.png) |

| Asset details | Request validation |
| --- | --- |
| ![Asset details](docs/screenshots/asset-detail.png) | ![Request validation](docs/screenshots/request-validation.png) |

| Ticket queue | Technician assignment |
| --- | --- |
| ![Ticket queue](docs/screenshots/ticket-queue.png) | ![Technician assignment](docs/screenshots/ticket-assignment.png) |

| Technician dashboard | Repair update |
| --- | --- |
| ![Technician dashboard](docs/screenshots/technician-dashboard.png) | ![Repair update](docs/screenshots/technician-update.png) |

![Priority filter](docs/screenshots/priority-filter.png)

![Desktop sign-in](docs/screenshots/sign-in-desktop.png)

| Sign in | Dashboard | Ticket filters |
| --- | --- | --- |
| ![Mobile sign-in](docs/screenshots/sign-in-mobile.png) | ![Mobile dashboard](docs/screenshots/admin-mobile.png) | ![Mobile status menu](docs/screenshots/status-filter-mobile.png) |

</details>

The recorded demonstration is shared separately with the submission.

## Architecture

![Request flow and the five ticket stages](diagrams/architecture.png)

| Layer | Implementation and rationale |
| --- | --- |
| [Web interface](frontend/src) | React and TypeScript let the three roles share typed forms and ticket views. Tailwind CSS adapts them to desktop and mobile. TanStack Query keeps results separate by user and filter. |
| [REST API](backend/src/main/java) | Java 21 and Spring Boot separate HTTP validation in controllers, business rules in services and persistence in Spring Data JPA repositories. Centralized error handling gives forms consistent validation messages. |
| [Storage](backend/src/main/resources/db/migration) | PostgreSQL enforces relationships and saves related changes together. Flyway versions the schema and Hibernate checks the mappings at startup. |

**Access control.** Spring Security uses sessions, CSRF protection and BCrypt password hashes. The server derives the reporter from the signed-in account and checks role and ticket ownership on each request.

**Concurrent updates.** The service locks the ticket, checks its version and writes the new state and history together. If someone else changed the ticket, the API returns `409` so the caller can reload it.

## Database

### Entity relationship diagram

![Keys and relationships across the seven application tables](diagrams/database.png)

| Tables | Purpose |
| --- | --- |
| `users`, `user_role_history` | Store accounts and record who changed each role and when. |
| `categories`, `assets` | Group devices by category and track serial number, location and status. |
| `tickets` | Link the reporter to the device and store the current priority, status and version. |
| `assignments`, `ticket_history` | Preserve assignment periods, status changes, notes, actors and timestamps. |

<details>
<summary>Schema constraints and indexes</summary>

- Role changes record the previous and new roles, target, administrator and timestamp in one transaction. Only first-admin provisioning can leave the actor empty.
- Email, category name and asset serial number are unique ignoring case. Foreign keys prevent deletion of referenced equipment or categories.
- The inventory index supports category and status filters. Ticket indexes support owner, asset and status lookups.
- The partial unique index on `assignments.ticket_id` applies when `ended_at IS NULL`. Reassignment ends the earlier assignment. Closing a ticket ends its active assignment.
- The first history row has a null previous status. Each ticket can have only one opening event. The timeline is ordered by timestamp and then event ID.

</details>

### Verify the same ticket in PostgreSQL

Open a third PowerShell window in the repository root. The following command uses the default local database and user.

```powershell
docker compose exec db psql -U assetops_local -d assetops
```

<details>
<summary>Show the SQL for the ticket, assignment and activity history</summary>

At the psql prompt, replace `123` with the ticket number shown in the browser. The three queries return the reporter and device, assignment periods and ordered events. Use `\q` to exit.

```sql
\set ticket_id 123
\pset pager off
BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;

SELECT t.id, t.status, t.version, u.name AS reporter, a.serial_number, c.name AS category
FROM tickets t
JOIN users u ON u.id = t.user_id
JOIN assets a ON a.id = t.asset_id
JOIN categories c ON c.id = a.category_id
WHERE t.id = :'ticket_id'::bigint;

SELECT x.ticket_id, admin.name AS assigned_by, tech.name AS technician,
       x.assigned_at, x.ended_at, x.ended_at IS NULL AS active
FROM assignments x
JOIN users admin ON admin.id = x.assigned_by
JOIN users tech ON tech.id = x.technician_id
WHERE x.ticket_id = :'ticket_id'::bigint
ORDER BY x.assigned_at, x.id;

SELECT h.ticket_id, h.id AS event_id, u.name AS actor, h.old_status,
       h.new_status, h.notes, h.created_at
FROM ticket_history h
JOIN users u ON u.id = h.changed_by
WHERE h.ticket_id = :'ticket_id'::bigint
ORDER BY h.created_at, h.id;

COMMIT;
```

For the completed walkthrough, expect the same serial number, a `CLOSED` ticket, an ended assignment to Karthik Raj and a timeline matching the employee view.

</details>

## API reference

Local base URL — `http://127.0.0.1:8081/api/v1`. The [OpenAPI contract](api/openapi.json) covers 26 application operations and the separate health check at `/actuator/health`.

| Task | Example request |
| --- | --- |
| Find equipment | `GET /assets?q=AO-1001&status=ACTIVE` |
| Report an issue | `POST /tickets` |
| Assign a technician | `POST /tickets/{id}/assign` |
| Record progress | `POST /tickets/{id}/notes` |
| Change status | `PATCH /tickets/{id}/status` |
| Read the ticket and history | `GET /tickets/{id}` |

<details>
<summary>Browse Swagger UI offline or run the Postman collection</summary>

Run these commands from the repository root to build the read-only Swagger viewer. Once built, the HTML file opens offline.

```powershell
npm.cmd --prefix api ci --ignore-scripts
npm.cmd --prefix api run build
Start-Process .\api\AssetOps-Swagger.html
```

Import [the runnable collection](postman/AssetOps.postman_collection.json) and set `demoPassword` locally to the value in `.env.demo`. Leave cookies enabled and run the folders in order against a local demo database. The collection contains 33 requests and 41 assertions. It leaves a closed example ticket for inspection.

</details>

<details>
<summary>Authentication, pagination and HTTP responses</summary>

1. Request `GET /auth/csrf`. Retain the session cookie. For writes, send `data.token` using the header name in `data.headerName`.
2. Send `POST /auth/login` as `application/x-www-form-urlencoded` with `email` and `password`. Use JSON for other request bodies. Fetch a fresh CSRF token after changing authentication.
3. Check `GET /auth/me` to confirm the current user. Send `POST /auth/logout` with the current token to end the session.

Successful JSON responses wrap the payload in `data`. Collection responses contain `items`, `page`, `size`, `totalElements` and `totalPages`. List requests accept `q`, zero-based `page` and `size` from 1 to 100 (default 20). For example, `GET /tickets?status=OPEN&priority=HIGH&q=battery&page=0&size=10` returns the first page of matching tickets visible to the caller.

| HTTP status | Meaning |
| --- | --- |
| 200 / 201 | Successful read or update / new resource created |
| 204 | Successful login, logout or deletion with an empty body |
| 400 | Invalid input. Field errors may appear in `errors`. |
| 401 / 403 | Sign-in required / access or CSRF check failed |
| 404 | Record not found |
| 409 | Conflict, including an outdated version, invalid transition or referenced record |

</details>

<details>
<summary>All endpoints, permissions and request fields</summary>

### Account and dashboard

| Method and path | Access | Input or result |
| --- | --- | --- |
| GET /auth/csrf | Public | Token and header name |
| POST /auth/register | Public | name, email, password. Always creates an employee. |
| POST /auth/login | Public | Form URL encoded email and password |
| POST /auth/logout | Session | Ends session |
| GET /auth/me | Signed in | id, name, email, role |
| PATCH /users/profile | Signed in | name |
| GET /admin/users | Admin | Search name or email with q. Optional role, page and size (1–100). Returns profiles without password hashes. |
| PATCH /admin/users/{id}/role | Admin | Send `{"role":"TECHNICIAN"}` or `{"role":"EMPLOYEE"}`. Returns the updated profile. Protected accounts and administrator grants return 403. Unchanged roles or active assignments return 409. |
| GET /users/technicians | Admin | Search technicians by name |
| GET /dashboard/stats | Signed in | Role-scoped tickets, assets, daily and recurring counts. Daily counts cover seven UTC days. |

### Inventory

| Method and path | Access | Input or result |
| --- | --- | --- |
| GET /assets | Employee, admin | q searches name, serial or location. Filter categoryId and status. |
| GET /assets/{id} | Employee, admin | Asset, category ID and name |
| POST /assets | Admin | name, serialNumber, location, categoryId, status |
| PUT /assets/{id} | Admin | Full asset body |
| DELETE /assets/{id} | Admin | Blocked for referenced assets |
| GET /categories | Employee, admin | Search by name |
| GET /categories/{id} | Employee, admin | Category details |
| POST /categories | Admin | name and optional description |
| PUT /categories/{id} | Admin | Replacement name and description |
| DELETE /categories/{id} | Admin | Blocked while assets use the category |

Asset status values are ACTIVE, MAINTENANCE and RETIRED.

### Maintenance

| Method and path | Access | Input or result |
| --- | --- | --- |
| GET /tickets | Signed in | Own, currently assigned or all tickets according to role. Filter status and priority. Search title, asset or serial. |
| POST /tickets | Employee | assetId, title, description, priority |
| GET /tickets/{id} | Owner, assigned technician, admin | ticket, description, location, technician, history |
| POST /tickets/{id}/assign | Admin | technicianId and version. Reassignment ends the previous assignment. |
| POST /tickets/{id}/notes | Assigned technician | notes and version |
| PATCH /tickets/{id}/status | Assigned technician or closing admin | status, version and optional notes |

Priority is LOW, MEDIUM or HIGH.

</details>

### Example ticket requests

<details>
<summary>JSON examples from creation to closure</summary>

Use actual IDs from the assets and technicians endpoints. Each successful ticket write returns the updated details. Read `data.ticket.id` and pass the latest `data.ticket.version` on subsequent writes. The example assumes no intervening changes.

| Actor | Method and path | JSON body |
| --- | --- | --- |
| Employee | POST /tickets | `{"assetId":3,"title":"Display flickers","description":"Occurs on battery power","priority":"HIGH"}` |
| Admin | POST /tickets/{id}/assign | `{"technicianId":7,"version":0}` |
| Technician | PATCH /tickets/{id}/status | `{"status":"IN_PROGRESS","version":1}` |
| Technician | POST /tickets/{id}/notes | `{"notes":"Reproduced on battery","version":2}` |
| Technician | PATCH /tickets/{id}/status | `{"status":"RESOLVED","notes":"Replaced cable and retested","version":3}` |
| Admin | PATCH /tickets/{id}/status | `{"status":"CLOSED","notes":"Verified with employee","version":4}` |

</details>

## Automated checks

[GitHub Actions](https://github.com/JLalithKumar/Auriseg-AssetOps/actions) tests the API against PostgreSQL, lints and builds the frontend, checks both container images and runs desktop and mobile browser tests. Successful release runs on `main` publish images to GitHub Container Registry. AWS deployment is manual.

<details>
<summary>Run Maven, frontend and Playwright checks locally</summary>

Use a development database. Start the demo and frontend first. In a third PowerShell window at the repository root run the following commands.

```powershell
Set-Location backend
.\mvnw.cmd test
Set-Location ..\frontend
npm.cmd run lint
npm.cmd run build
npm.cmd run test:e2e
$env:MOBILE_TEST = '1'
npm.cmd run test:e2e
Remove-Item Env:MOBILE_TEST
```

The browser tests use Chrome. Run all three scenarios at both widths with the demo profile. The directory test covers promotion, session invalidation, technician sign-in and restoration of employee access. The handoff test skips if `.env.demo` is missing. It checks inventory CRUD, role transitions and the matching PostgreSQL history.

</details>

## AWS deployment

Local review works independently of AWS. The Sydney demo uses one EC2 instance with a **60-minute shutdown timer from boot**. The timer also runs during active sessions. CloudFront can return a 504 while the instance is stopped.

![CloudFront and three services on the Sydney EC2 instance](diagrams/aws.png)

CloudFront serves HTTPS to the browser and forwards requests over restricted HTTP to Nginx. The API and database have no public ports. The operator uses Systems Manager to deploy verified images. The demo uses fictional data and a separate PostgreSQL volume. Real user data would require origin encryption and individual credentials.

<details>
<summary>Run the isolated assessment stack behind an HTTPS proxy</summary>

Use `compose.assessment.yaml` for a temporary review with fictional users. It runs an independent Compose project named `assetops-assessment`. Its PostgreSQL database is `assetops_demo`, its data lives on a separate volume, and only the Nginx service binds to host loopback at port 18081. The original `assetops` database is never connected to this stack. To avoid a host port conflict, stop any previous assessment stack using this port first.

1. Build the runtime images using the container build instructions below or load a tested release. Give the API and web images a matching, separate tag, for example `assetops-api:assessment` and `assetops-web:assessment`.
2. In a private, ignored `.env.assessment` file set `ASSESSMENT_TAG` to the matching tag. Generate separate random values for `DEMO_DB_PASSWORD` and `ASSETOPS_DEMO_PASSWORD` (at least 16 characters). Retain this file with the assessment volume and keep it out of screenshots.
3. Run `docker compose --env-file .env.assessment -f compose.assessment.yaml up -d --no-build --wait`. Place an HTTPS proxy in front of the loopback endpoint. The demo uses secure session cookies. Never publish the database or API ports.
4. Sign in with one of the five seeded accounts using the generated assessment login password, or register your own fictional employee. The fresh database contains one administrator, two technicians, two employees, five categories, twenty assets and eighteen tickets. Subsequent starts preserve changes. The shared sample password is suitable only for a controlled demonstration.
5. Run `docker compose --env-file .env.assessment -f compose.assessment.yaml stop` after the review. The service containers remain stopped across host restarts until explicitly started.

</details>

## Additional setup options

<details>
<summary>How the local scripts and configuration files work</summary>

| File | Purpose |
| --- | --- |
| `compose.yaml` | Defines the PostgreSQL 17 service named `db`, the local port mapping, a readiness check and the persistent `pgdata` volume. React and Spring Boot run on the host. |
| `Start-Database.ps1` | Creates `.env` from `.env.example` with a random database password if missing, validates Compose, starts PostgreSQL, waits for readiness and runs the database checks. |
| `Start-Demo.ps1` | Creates `.env.demo` if missing, supplies the demo password to Spring Boot and starts the API with the Maven wrapper and the `demo` profile. |
| `.env` | Sets `POSTGRES_DB` (assetops), `POSTGRES_USER` (assetops_local), `POSTGRES_PORT` (5432) and `POSTGRES_PASSWORD`. Spring Boot reads the same settings as Compose. |

</details>

<details>
<summary>Manage roles or provision the first administrator without demo data</summary>

**Run without sample data.** On a fresh database, replace the demo launcher with `Set-Location backend` followed by `.\mvnw.cmd spring-boot:run`. This profile leaves existing data intact. Use the demo profile for the three-role walkthrough.

Registration always creates an employee. The local demo profile provisions its administrator and technicians when it seeds a fresh database. An address such as `admin@assetops.test` carries no special permissions on a different installation.

On a deployment without demo data, first register an account you control and verify you can sign in. A database operator must independently verify its owner and ID. Run the following in the repository root with psql configured for that deployment after migration V3. Replace both example values.

```sh
psql -X -v account_id=42 -v account_email=owner@example.test -f ops/first-admin.sql
```

The script takes a transaction lock and promotes exactly one matching employee only if no administrator exists. A failed match or existing administrator aborts the operation. It leaves passwords unchanged. Keep database credentials and administrator access private.

1. Sign out and sign back in with the administrator account. Open **Users** and search by name or email.
2. Verify the account ID and ownership before choosing **Promote to technician** and confirming. Public registration does not verify email ownership.
3. Sign back in as the promoted user to open **Assigned tickets**. The administrator can now select them when assigning a ticket.
4. To restore employee access, close or reassign any active tickets, then choose **Make employee**. Administrator rows are protected. Existing sessions expire on the next authenticated request after a role change.

</details>

<details>
<summary>Build and run all three services in Docker</summary>

Use the existing local `.env` and `.env.demo` from the first demo run. Keep Docker Desktop running. These commands build the application on the host, so the final images only need a Java runtime and Nginx. Run from the repository root in PowerShell.

```powershell
Set-Location backend
.\mvnw.cmd -DskipTests package
Set-Location ..\frontend
npm.cmd ci
npm.cmd run build -- --assetsDir static
Set-Location ..
$env:ASSETOPS_DEMO_PASSWORD = (Get-Content .env.demo -Raw).Trim()
$env:APP_PORT = '18080'
$stack = @('compose', '-p', 'assetops-local-demo', '-f', 'compose.app.yaml', '-f', 'compose.demo.yaml')
docker @stack up --build -d --wait --wait-timeout 240
docker @stack ps
```

Open [the container demo](http://127.0.0.1:18080/) when all three services are healthy. Nginx serves the compiled React interface, forwards API traffic to Spring Boot and handles direct links to ticket and asset pages. Bundles use `/static/` to keep the `/assets` page available to React Router.

This stack has its own PostgreSQL volume. Use the seeded accounts or register a new employee here. Local records from the quick start stay in the original database. In the same terminal, run `docker @stack stop` to stop the demo and `docker @stack start` to resume it. Keep the volume to retain records. Close the terminal when finished to discard the temporary environment variables.

The base file `compose.app.yaml` keeps the API and database internal and binds Nginx to the host loopback address. It expects HTTPS termination for secure session cookies. The local-only `compose.demo.yaml` override enables demo accounts, uses HTTP cookies for localhost and exposes PostgreSQL on loopback port 55433 for browser tests. Keep this override off public hosts.

</details>
