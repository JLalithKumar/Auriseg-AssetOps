# AssetOps

AssetOps tracks equipment faults from the employee report through technician assignment, repair and administrator closure. The ticket timeline records each decision alongside its author.

[Download the 96-second demo](https://raw.githubusercontent.com/JLalithKumar/Auriseg-AssetOps/main/docs/demo/AssetOps-Demo.mp4) · [Chapters and replay guide](docs/13-demo.md)

[API reference](docs/API.md) · [Postman collection](postman/AssetOps.postman_collection.json) · [Database and ER diagram](docs/DATABASE.md) · [Test results](docs/11-verification.md) · [Technical walkthrough](docs/14-walkthrough.md)

![Administrator dashboard with inventory and maintenance statistics](docs/screenshots/admin-dashboard.png)

## Run the assessment demo on Windows

Install JDK 21 with JAVA_HOME set, Node.js 24 with npm, PowerShell and Docker Desktop with its Linux engine running. The first start downloads dependencies. Leave ports 5432, 8081 and 5173 free. Start in the project root.

**Terminal 1** starts PostgreSQL, creates the schema and loads fictional equipment, accounts and tickets.

```powershell
.\Start-Database.ps1
.\Start-Demo.ps1
```

**Terminal 2** starts the interface.

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run dev
```

Open [AssetOps](http://127.0.0.1:5173). Find the generated local password in .env.demo in the project root. This file and .env are ignored by Git. Keep them with the local database and out of screenshots.

| Role | Email | Try this |
| --- | --- | --- |
| Employee | employee@assetops.test | Find AO-1001 and report a charging problem |
| Administrator | admin@assetops.test | Find the new ticket and assign Karthik Raj |
| Technician | tech@assetops.test | Start work, add a note and resolve the issue |
| Administrator | admin@assetops.test | Verify the repair and close the ticket |

Sign out between roles or use separate browser profiles. Return to the employee view and open the timeline. For the live assessment, register your own employee first. See the [full walkthrough](docs/09-dashboards.md) and [matching SQL records](docs/07-tickets.md).

## Design decisions

The React and TypeScript client uses Vite, Tailwind and TanStack Query. Spring Boot groups Java code by feature and checks permissions on the server. Controllers validate input, services manage transactions and repositories handle persistence. The browser uses a session cookie and CSRF headers.

PostgreSQL enforces relationships and prevents two active assignments on the same ticket. Flyway versions the schema. A ticket stores its current state for fast listing. Separate history and assignment records preserve the sequence for review. Administrator closure is a project decision. See the [integration review](docs/10-integration.md) for coverage and [API walkthrough](docs/12-api-walkthrough.md) for the collection.

## Development without sample data

On a fresh database these steps start the standard profile. They do not remove previously seeded records.



Use JDK 21 with JAVA_HOME set, Node.js 24 with npm, Docker Desktop in Linux container mode and PowerShell. Run each block in a separate terminal starting at the repository root.

### Database and API

```powershell
.\Start-Database.ps1
Set-Location backend
.\mvnw.cmd test
.\mvnw.cmd spring-boot:run
```

Check http://127.0.0.1:8081/actuator/health for UP. Tests use the local database. For direct IntelliJ runs use backend as working directory and add -Duser.timezone=UTC to VM options.

### Frontend

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run lint
npm.cmd run build
npm.cmd run dev
```

Open http://127.0.0.1:5173/ and sign in or create an employee account. Stop each development server with Ctrl+C. Run docker compose stop db from the repository root to pause PostgreSQL.

See [database setup](docs/01-postgresql.md) and [application walkthrough](docs/02-initialization.md).

See the [schema and ER diagram](docs/DATABASE.md) and [Phase 3 walkthrough](docs/03-database.md). Flyway applies migrations at application or integration test startup. Use a development database for tests.

[Phase 4 backend guide](docs/04-backend.md) covers JPA mappings, repository queries, DTOs and MVC error handling.

[Phase 5 authentication API and learning guide](docs/05-authentication.md) includes the session, CSRF and profile request sequence.

[Phase 6 inventory API and learning guide](docs/06-inventory.md) includes CRUD examples, role permissions, pagination and filters.

[Phase 7 maintenance API guide](docs/07-tickets.md) covers assignment, progress notes, history and concurrent updates.

[Phase 8 React walkthrough](docs/08-frontend.md) includes the employee browser test and desktop and mobile screenshots.

[Phase 10 integration review](docs/10-integration.md) maps requirements to tests, screenshots and instructions for desktop and mobile verification.

[Interface walkthrough](docs/16-interface.md) covers asset lookup, the ticket tracker, and the optional Three.js scene on the sign-in page.

[Ticket filters](docs/17-ticket-filters.md) · [Priority menu](docs/screenshots/priority-filter.png) · [Mobile status menu](docs/screenshots/status-filter-mobile.png)
