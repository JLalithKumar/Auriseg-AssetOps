# Phase 2 · From React to PostgreSQL

## 1. Understand the starting point

The repository root holds Compose, the ignored .env and both applications. The [quick start](../README.md) contains the repeatable commands. The two scaffolding steps below were run once. Do not run them over existing work.

Spring Initializr generated a Maven project in backend with group com.assetops, artifact assetops-api, Java 21 and Spring Boot 4.2.0. Web MVC handles HTTP requests. Actuator provides health checks. Validation will check input constraints. JPA maps objects to database records and the PostgreSQL JDBC driver communicates with the server.

The frontend scaffold command was

```powershell
npm.cmd create vite@9.4.0 frontend --yes -- --template react-ts --no-interactive
```

The generator creates a React and TypeScript project. Running npm.cmd install inside frontend resolved packages and wrote package-lock.json. On a fresh checkout npm.cmd ci installs those locked versions. The .cmd suffix selects Windows command shims.

## 2. Trace a request

1. Vite serves index.html on 127.0.0.1 port 5173. The module src/main.tsx mounts App inside the root element.
2. App.tsx starts with a checking message. Its effect fetches /actuator/health and cancels outstanding work on unmount. It displays Services online only for a successful response with status UP.
3. vite.config.ts forwards /actuator and future /api requests to Spring Boot on port 8081. This dev proxy lets the browser use relative paths. A production deployment will need equivalent routing.
4. AssetOpsApplication starts Spring and embedded Tomcat. Actuator collects health indicators including database connectivity. The client gets a summary without credentials.
5. Spring imports the root .env as Java properties. The datasource uses the same database, port and credentials as Compose. The server uses a pooled JDBC connection. The React client never receives the database password.

## 3. Read the configuration

Open backend/src/main/resources/application.properties. The two optional file locations support launching from backend or the project root. Spring needs the POSTGRES variables even when the file is absent. The local database bootstrap user is temporary for development. Use a restricted runtime role before deployment.

Setting ddl-auto to none leaves schema changes to the upcoming migrations. Disabling open-in-view keeps lazy database access out of HTTP response rendering. Only the health endpoint is exposed through Actuator. Both development servers bind to loopback.

## 4. Reproduce the checks

- From backend, .\mvnw.cmd test compiles and runs the integration test. SpringBootTest loads the application and injects JdbcTemplate. The test executes SELECT version() and checks that PostgreSQL answered. It needs the running database. It creates no business tables.
- .\mvnw.cmd spring-boot:run starts the API. For this verification the installed Maven 3.9.14 ran test and spring-boot:run with an isolated dependency cache. The supplied wrapper pins Maven for other checkouts.
- From frontend, npm.cmd run lint checks source with Oxlint. npm.cmd run build checks TypeScript and creates optimized assets in dist. npm.cmd run dev serves source files with automatic updates.
- Run the following in a separate PowerShell window while both servers run.

```powershell
(Invoke-RestMethod http://127.0.0.1:8081/actuator/health).status
(Invoke-RestMethod http://127.0.0.1:5173/actuator/health).status
```

Both returned UP on 14 December 2026. One database integration test passed with zero failures. Lint and production build passed. If only the second request fails, inspect the Vite proxy and port. If both fail, start with the backend logs and database availability.

## 5. Debugging lessons from this setup

- Another service already used 8080. We moved the API and both proxy routes to 8081 without stopping that service.
- PostgreSQL rejected the Java time-zone name Asia/Calcutta before Hibernate could discover the SQL dialect. The first database error identified the cause. The Maven run and test plugins use UTC. For a direct Java launch add -Duser.timezone=UTC before -jar or set that VM option in IntelliJ. Convert timestamps to local time for display.
- Windows blocked dynamic attachment of the Mockito agent. Surefire now loads the agent at JVM startup using the managed Mockito version. This avoids depending on late attachment.
- The two health requests verify HTTP routing. The separate SQL test verifies a database query. Testing employee registration, persistent records and role permissions comes after those features exist.

## 6. Check your understanding

Explain why React uses a relative URL, why a successful frontend build cannot prove database connectivity, and why an ignored .env still needs a committed .env.example. Trace one request from App.tsx to Actuator before starting the schema.
