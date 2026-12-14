# Phase 11 · Session handling and clean-build verification

## What changed

The session query identifies the signed-in account. A separate query cache now belongs to each mounted workspace. When the identity changes, React releases the previous workspace. A response that finishes after logout therefore updates only its old cache.

Browser tabs share cookies on the same site. Clearing one tab's React state leaves other tabs unaware. [App.tsx](../frontend/src/App.tsx) uses BroadcastChannel to announce that the login state changed. The message carries no profile or password. Receiving tabs clear the current profile and ask the server for the current user. The server still determines permissions.

## Checks run on 14 December 2026

| Check | Evidence |
| --- | --- |
| Login and logout | [Real HTTP test](../backend/src/test/java/com/assetops/SessionHttpTests.java) checked rotation, HttpOnly, SameSite=Lax, no-store profile responses, a rejected logout without CSRF, successful logout with CSRF, and a subsequent 401. |
| Role boundaries | [Workflow tests](../backend/src/test/java/com/assetops/TicketWorkflowTests.java) cover ownership, active assignment and admin decisions. [Race test](../backend/src/test/java/com/assetops/AssignmentRaceTests.java) checks competing assignments. |
| Cross-tab logout | [Employee browser test](../frontend/e2e/employee.spec.ts) opens a second profile tab. Signing out in the first redirects both to login. |
| Dependency and file checks | npm audit --omit=dev reported zero known production dependency advisories at verification time. Git tracks only .env.example among environment files. Neither generated password appeared in tracked text files. |
| Clean source build | Git archive of 4f2afd9, fresh npm ci, lint and build, Maven Wrapper with cached dependencies, two Flyway migrations into a new database, 23 backend tests passed. |
| Browser verification | Both employee and handoff scenarios passed on desktop and again at mobile widths after restarting the API. Each handoff compares the UI history with PostgreSQL. |
| Restart | Start-Demo.ps1 ran twice on the same local PostgreSQL database. Before and after the API restart there were five accounts, 20 assets, 18 tickets and 58 history entries. No duplicate demo inventory was created. |

## Reproduce

Follow the [README](../README.md) using a development database. The [Phase 10 commands](10-integration.md) run desktop and narrow-screen checks. Chrome must be installed. Both browser scenarios should run with the demo profile. A skipped handoff means the local demo password file is absent.

This run used PostgreSQL 17.12 on 55432 and isolated API and Vite ports 8091 and 5183. For alternative ports set SERVER_PORT consistently for Spring Boot and Vite, pass --port to Vite and set ASSETOPS_TEST_PORT for Playwright. Defaults remain 5432, 8081 and 5173. The isolated test pool used SPRING_DATASOURCE_HIKARI_MAXIMUMPOOLSIZE=3.

## Limits

Windows blocked the local Git clone helper. A committed-source archive exercised a clean source tree. Docker engine access was unavailable, so the test covered the API restart with PostgreSQL running. Verify a fresh GitHub checkout, Docker volume persistence and reviewer access before submission. The dependency result covers the production npm tree only. This development configuration uses loopback HTTP and local demo roles. Keep demo credentials out of published material and use a separate environment for deployment.
