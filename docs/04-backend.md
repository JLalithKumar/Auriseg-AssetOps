# Phase 4 · From a request to a database row

Start with [Ticket.java](../backend/src/main/java/com/assetops/ticket/Ticket.java) and compare it with the tickets table in [V1](../backend/src/main/resources/db/migration/V1__assetops_schema.sql).

## 1. Read the mapping

Spring scans the packages under com.assetops. Each feature owns an entity and a Spring Data repository. A category groups assets. A ticket references an employee and an asset. Assignments and history reference the ticket and the people involved.

- @Entity registers a Java class with JPA. @Table identifies the table. Hibernate uses the protected empty constructor when reading rows.
- @Id and IDENTITY let PostgreSQL generate the primary key. New objects have no ID until inserted.
- @ManyToOne describes a reference shared by many rows. @JoinColumn maps reporter to user_id. LAZY delays reading the referenced object until needed. Map responses inside a transaction because open-in-view is disabled.
- EnumType.STRING stores names like OPEN. Renaming an enum constant requires a data migration if the stored name changes.
- @Version lets Hibernate detect conflicting ticket updates. A future service must still authorize each action and enforce the lifecycle.
- Flyway owns schema changes. Hibernate now runs validate on startup to detect missing tables and incompatible column types. Database tests separately exercise uniqueness and check constraints.

## 2. Follow a repository call

Open [FoundationTests](../backend/src/test/java/com/assetops/FoundationTests.java). Spring injects repository implementations generated from the interfaces. The test saves rows, flushes pending SQL, clears the persistence context and reads them again. Clearing prevents a cached entity from masking an incorrect mapping.

findByReporterId uses the reporter relationship and its id. PageRequest.of(0, 10) requests the first ten records. findByTicketIdAndEndedAtIsNull selects the current assignment. The history query orders by timestamp and then ID to give consistent results when timestamps match.

This fixture exercises persistence only. It deliberately writes directly through repositories and rolls back. The future assignment service must also update status and append an event in one transaction.

## 3. Trace a request without publishing an endpoint

Open [ApiContractTests](../backend/src/test/java/com/assetops/ApiContractTests.java). The probe controller exists only in the test suite. MockMvc sends JSON through Spring MVC without launching a public endpoint.

CreateTicketRequest accepts assetId, title, description and priority. It omits reporter and status so a future controller can take the identity from the authenticated session and the entity can start at OPEN. A positive asset ID still needs an existence check in the service.

A valid response wraps its payload in data. TicketSummary and UserProfile explicitly select public fields. The password hash is omitted from UserProfile and ignored during JSON serialization of User.

ApiExceptionHandler extends Spring's MVC exception handler. Invalid input produces HTTP 400 with field errors. Malformed JSON yields a 400 problem response. Integrity and optimistic locking conflicts return 409 without exposing SQL. These are the conventions for future application controllers. Actuator keeps its own health format.

## 4. Run the tests

With the local PostgreSQL service running, open PowerShell in the repository root.

```powershell
Set-Location backend
.\mvnw.cmd test
```

Maven compiles the project and runs JUnit through Surefire. The verified run used installed Maven with the local dependency cache. Eleven tests passed including the seven earlier database checks, one JPA round trip and three MVC tests. No new Flyway migration was needed.

**Practice** — Explain why checking assetId for a positive number cannot establish ownership. Then find the two lines in FoundationTests that force a fresh database read. Finally, explain why adding passwordHash to a public record would be unsafe even if the entity getter is ignored.
