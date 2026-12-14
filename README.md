# AssetOps

Local development checkpoint for the Auriseg IT asset and maintenance platform. The service health check and versioned PostgreSQL schema are implemented. Session authentication and profile APIs are available. Inventory and category APIs support search, filtering and administration. Ticket APIs support the five-stage maintenance workflow. Employees can browse equipment, report an issue, track ticket history and edit their profile. Admins manage assets, categories and assignments. Technicians record notes and resolve tickets. Each dashboard shows role-specific counts.

## Demonstration

See the [role accounts, dashboard guide and screenshots](docs/09-dashboards.md). To include sample data, run the following commands in the repository root instead of the standard database and API block below. Start the frontend separately as described below.

```powershell
.\Start-Database.ps1
.\Start-Demo.ps1
```

The local demo password is generated in .env.demo and excluded from Git. Keep it private. Only use demo data in a development database.

## Windows quick start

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
