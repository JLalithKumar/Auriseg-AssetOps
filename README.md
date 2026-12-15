# AssetOps

AssetOps tracks IT equipment and maintenance requests. An employee reports a fault against a specific device, an administrator assigns a technician, and the employee can follow the repair through closure. The administrator dashboard highlights devices with repeat requests.

![Service overview showing ticket activity, status counts and devices with repeat requests](docs/screenshots/admin-dashboard.png)

[Run locally](#run-locally) · [Architecture](#architecture) · [Database and ER diagram](#database) · [API reference](#api-reference) · [AWS deployment](#aws-deployment) · [Screenshots](#screenshots)

## Run locally

Use Windows PowerShell, Git, JDK 21 with `JAVA_HOME` set, Node.js 24 with npm, and Docker Desktop running Linux containers. The Maven wrapper is included. Allow time for the first image and dependency downloads. The default ports are 5432 for PostgreSQL, 8081 for Spring Boot and 5173 for Vite.

**1. Get the project and start the database.** In the first PowerShell window run these commands.

```powershell
git clone https://github.com/JLalithKumar/Auriseg-AssetOps.git
Set-Location Auriseg-AssetOps
.\Start-Database.ps1
```

Wait for `Database checks passed`. The script checks connectivity and runs a temporary create, read, update and delete test. It rolls the test back so the application database stays clean.

**2. Start the API.** In the same window run the demo launcher. Leave it running.

```powershell
.\Start-Demo.ps1
```

Flyway applies the schema migrations. The demo profile seeds fictional users, assets and tickets on the first run. Check [API health](http://127.0.0.1:8081/actuator/health) for `UP`.

**3. Start the interface.** Open a second PowerShell window in the cloned repository root.

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run dev
```

Open [AssetOps](http://127.0.0.1:5173/) in Chrome. Register an employee with a unique email and a password of at least 12 characters, or use a seeded account below.

### Demo accounts

The seeded accounts share the password generated locally in `.env.demo` in the repository root. Read it privately before screen sharing. A newly registered employee uses the password chosen during registration.

| Role | Demo email | Access |
| --- | --- | --- |
| Employee | `employee@assetops.test` | Browse assets, report issues and track personal requests |
| Administrator | `admin@assetops.test` | Manage categories and assets, review all tickets, assign work and confirm closure |
| Technician | `tech@assetops.test` | Work on tickets assigned to Karthik Raj, add notes and resolve faults |

Sign out between roles or use separate Chrome profiles. Ordinary tabs share the session. All roles can edit their own display name. Public registration creates employees only.

### Configuration and startup files

| File | Purpose |
| --- | --- |
| `compose.yaml` | Defines the PostgreSQL 17 service named `db`, the local port mapping, a readiness check and the persistent `pgdata` volume. React and Spring Boot run on the host. |
| `Start-Database.ps1` | Creates `.env` from `.env.example` with a random database password if missing, validates Compose, starts PostgreSQL, waits for readiness and runs the database checks. |
| `Start-Demo.ps1` | Creates `.env.demo` if missing, supplies the demo password to Spring Boot and starts the API with the Maven wrapper and the `demo` profile. |
| `.env` | Sets `POSTGRES_DB` (assetops), `POSTGRES_USER` (assetops_local), `POSTGRES_PORT` (5432) and `POSTGRES_PASSWORD`. Spring Boot reads the same settings as Compose. |

Keep both generated files private and together with the database volume. Changing either file does not reset passwords already stored in PostgreSQL. If port 5432 is occupied, choose a free `POSTGRES_PORT` in `.env`, rerun the database launcher and restart the API.

**Stop and restart.** Press Ctrl+C in the frontend and API windows. From the repository root, run `docker compose stop db` to stop PostgreSQL while retaining its data. To resume, repeat the startup commands without cloning again. If the database does not become healthy, check `docker compose ps` and `docker compose logs db`.

**Run without sample data.** On a fresh database, replace the demo launcher with `Set-Location backend` followed by `.\mvnw.cmd spring-boot:run`. This profile leaves existing data intact. Use the demo profile for the three-role walkthrough.

## Manage users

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

## Review a maintenance request

1. **Employee** — Register, sign out and sign in again. Choose **Find an asset**, search for `AO-1001`, and filter by **Laptop** and **Active**. Open the device and choose **Report issue**. Submit the blank form to see the validation messages. Add a title and description, choose **High**, submit and note the ticket ID.
2. **Administrator** — Open **All tickets**. Filter by **Open** and **High**. Find the new ticket and assign **Karthik Raj**.
3. **Technician** — Open **Assigned tickets**, select the same ticket and choose **Start work**. Add a progress note, describe the repair and choose **Mark resolved**.
4. **Administrator** — Verify the result, add a closure note and choose **Close ticket**. This separates the technician's repair from administrative confirmation.
5. **Employee** — Return to **My tickets**. Compare the five stages with **Activity history** and the SQL results below. A standalone note creates an additional event without changing the status.

`OPEN` → `ASSIGNED` → `IN_PROGRESS` → `RESOLVED` → `CLOSED`

## Architecture

![Request flow and the five ticket stages](diagrams/architecture.png)

React Router handles navigation. TanStack Query keeps results separate by user and applied filters. The sign-in page loads Three.js on desktop and has a static illustration fallback.

Spring Security authenticates the session. Passwords are hashed with BCrypt. The backend checks roles and record ownership before returning or changing data. For example, the server derives the reporter from the signed-in principal. The form supplies the device and issue details.

A ticket stores its current status for list queries. Updates lock the ticket, check the submitted version and write the activity history in the same transaction. The database also prevents two active assignments for one ticket. A stale update returns HTTP 409 so the user can review newer changes.

## Database

Flyway creates seven application tables from `backend/src/main/resources/db/migration/`. Hibernate validates the mappings on startup. Flyway also maintains its own migration history.

### Entity relationship diagram

![Entity relationship diagram for the seven PostgreSQL tables](diagrams/database.png)

### Constraints and indexes

- Role changes record the previous and new roles, target, administrator and timestamp in one transaction. Only first-admin provisioning can leave the actor empty.
- Email, category name and asset serial number are unique ignoring case. Foreign keys prevent deletion of referenced equipment or categories.
- The inventory index supports category and status filters. Ticket indexes support owner, asset and status lookups.
- The partial unique index on `assignments.ticket_id` applies when `ended_at IS NULL`. Reassignment ends the earlier assignment. Closing a ticket ends its active assignment.
- The first history row has a null previous status. Each ticket can have only one opening event. The timeline is ordered by timestamp and then event ID.

### Verify the same ticket in PostgreSQL

From the repository root, open the PostgreSQL client using the default database and role. Substitute your configured values if you changed them.

```powershell
docker compose exec db psql -U assetops_local -d assetops
```

At the psql prompt, replace `123` with the ticket number shown in the browser. The three queries return the reporter and device, assignment periods and ordered events. Use `\q` to exit.

```sql
\set ticket_id 123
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

## API reference

The [OpenAPI 3.0.3 contract](api/openapi.json) documents 26 application operations and the health check. To browse the schemas and status codes in Swagger UI, run the following in PowerShell from the repository root. Node.js 24 and npm are sufficient. The first command installs only documentation dependencies.

```powershell
npm.cmd --prefix api ci --ignore-scripts
npm.cmd --prefix api run build
Start-Process .\api\AssetOps-Swagger.html
```

The generated file works offline. Live requests are disabled in the viewer. Use the Postman collection below to exercise login, session cookies, CSRF and the ticket workflow against a local database. The OpenAPI file is maintained alongside the controllers. No Swagger endpoint is exposed on the deployed application.

The development base URL is `http://127.0.0.1:8081/api/v1`. The health endpoint is `GET /actuator/health` outside this prefix.

### Authentication and responses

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

### Example ticket requests

Use actual IDs from the assets and technicians endpoints. Each successful ticket write returns the updated details. Read `data.ticket.id` and pass the latest `data.ticket.version` on subsequent writes. The example assumes no intervening changes.

| Actor | Method and path | JSON body |
| --- | --- | --- |
| Employee | POST /tickets | `{"assetId":3,"title":"Display flickers","description":"Occurs on battery power","priority":"HIGH"}` |
| Admin | POST /tickets/{id}/assign | `{"technicianId":7,"version":0}` |
| Technician | PATCH /tickets/{id}/status | `{"status":"IN_PROGRESS","version":1}` |
| Technician | POST /tickets/{id}/notes | `{"notes":"Reproduced on battery","version":2}` |
| Technician | PATCH /tickets/{id}/status | `{"status":"RESOLVED","notes":"Replaced cable and retested","version":3}` |
| Admin | PATCH /tickets/{id}/status | `{"status":"CLOSED","notes":"Verified with employee","version":4}` |

### Postman

Import [the runnable collection](postman/AssetOps.postman_collection.json) and set `demoPassword` locally to the value in `.env.demo`. Leave cookies enabled and run the folders in order against a local demo database. The collection contains 33 requests and 41 assertions. It leaves a closed example ticket for inspection.

## Optional container demo and continuous integration

The quick start above remains the simplest way to run the project. To test the packaged app instead, use the existing local `.env` and `.env.demo` from the first demo run. Keep Docker Desktop running. These commands build the application on the host, so the final images only need a Java runtime and Nginx. Run from the repository root in PowerShell.

```powershell
Set-Location backend
.\mvnw.cmd -DskipTests package
Set-Location ..\frontend
npm.cmd ci
npm.cmd run build -- --assetsDir static
Set-Location ..
$env:ASSETOPS_DEMO_PASSWORD = (Get-Content .env.demo -Raw).Trim()
$env:APP_PORT = '18080'
$stack = @('compose', '-p', 'assetops-verify18', '-f', 'compose.app.yaml', '-f', 'compose.demo.yaml')
docker @stack up --build -d --wait --wait-timeout 240
docker @stack ps
```

Open [the container demo](http://127.0.0.1:18080/) when all three services are healthy. Nginx serves the compiled React interface, forwards API traffic to Spring Boot and handles direct links to ticket and asset pages. Bundles use `/static/` to keep the `/assets` page available to React Router.

This stack has its own PostgreSQL volume. Use the seeded accounts or register a new employee here. Local records from the quick start stay in the original database. In the same terminal, run `docker @stack stop` to stop the demo and `docker @stack start` to resume it. Keep the volume to retain records. Close the terminal when finished to discard the temporary environment variables.

The base file `compose.app.yaml` keeps the API and database internal and binds Nginx to the host loopback address. It expects HTTPS termination for secure session cookies. The local-only `compose.demo.yaml` override enables demo accounts, uses HTTP cookies for localhost and exposes PostgreSQL on loopback port 55433 for browser tests. Keep this override off public hosts.

**GitHub Actions** runs on pushes and pull requests to main. It provisions disposable PostgreSQL, verifies the API with Maven, lints and builds React, builds both images, checks health, direct browser routes and authentication, then runs the desktop and mobile browser suites. Skipped browser tests fail the job. The workflow removes its own disposable stack after the run. The verification job has read-only repository access. After a successful push or manual run on main, a separate job publishes the tested images to GitHub Container Registry and verifies both by digest. Pull requests skip publication. The release artifact contains a release.env file with API_IMAGE and WEB_IMAGE for compose.release.yaml. The workflow never deploys to AWS.

## AWS deployment

![CloudFront to Nginx, Spring Boot and PostgreSQL on one Sydney EC2 instance](diagrams/aws.png)

The assessment was tested in Sydney on one Linux t3.small instance with a 20 GiB gp3 disk. CloudFront provides HTTPS to the browser. The origin connection uses HTTP on port 8088 with a security group restricted to the CloudFront origin-facing prefix list. Nginx checks the distribution hostname and forwards requests to the web container on loopback. CloudFront forwards cookies, query parameters and request headers with caching disabled. PostgreSQL and the API have no public ports.

GitHub Actions verifies and publishes images. The demonstration uses an operator-initiated deployment through Systems Manager. Tested runtime images were transferred as a checksum-verified archive, then started with Compose. This is a temporary environment for fictional data. Encrypt the origin connection and replace shared demo credentials before handling real user information.

A systemd timer stops the instance one hour after boot, including during active sessions. The public endpoint can time out while the host is stopped. After a restart, the operator checks the origin DNS, opens the demo and verifies the web page, health response and signed-out API response. The local instructions above work independently of AWS.

## Isolated assessment database

Use `compose.assessment.yaml` for a temporary review with fictional users. It runs an independent Compose project named `assetops-assessment`. Its PostgreSQL database is `assetops_demo`, its data lives on a separate volume, and only the Nginx service binds to host loopback at port 18081. The original `assetops` database is never connected to this stack. To avoid a host port conflict, stop any previous assessment stack using this port first.

1. Build the runtime images as described above or load a tested release. Give the API and web images a matching, separate tag, for example `assetops-api:assessment` and `assetops-web:assessment`.
2. In a private, ignored `.env.assessment` file set `ASSESSMENT_TAG` to the matching tag. Generate separate random values for `DEMO_DB_PASSWORD` and `ASSETOPS_DEMO_PASSWORD` (at least 16 characters). Retain this file with the assessment volume and keep it out of screenshots.
3. Run `docker compose --env-file .env.assessment -f compose.assessment.yaml up -d --no-build --wait`. Place an HTTPS proxy in front of the loopback endpoint. The demo uses secure session cookies. Never publish the database or API ports.
4. Sign in with one of the five seeded accounts using the generated assessment login password, or register your own fictional employee. The fresh database contains one administrator, two technicians, two employees, five categories, twenty assets and eighteen tickets. Subsequent starts preserve changes. The shared sample password is suitable only for a controlled demonstration.
5. Run `docker compose --env-file .env.assessment -f compose.assessment.yaml stop` after the review. The service containers remain stopped across host restarts until explicitly started.

## Automated checks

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

## Screenshots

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

| Activity history | Priority filter |
| --- | --- |
| ![Activity history](docs/screenshots/ticket-history.png) | ![Priority filter](docs/screenshots/priority-filter.png) |

<details>
<summary>Sign-in page and mobile layouts</summary>

![Desktop sign-in](docs/screenshots/sign-in-desktop.png)

| Sign in | Dashboard | Ticket filters |
| --- | --- | --- |
| ![Mobile sign-in](docs/screenshots/sign-in-mobile.png) | ![Mobile dashboard](docs/screenshots/admin-mobile.png) | ![Mobile status menu](docs/screenshots/status-filter-mobile.png) |

</details>
