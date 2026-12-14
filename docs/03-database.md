# Phase 3 · Build and verify the relational model

Start with the [ER diagram](DATABASE.md). Follow one laptop from its category to an issue, its technician and the recorded status changes. The [SQL file](../backend/src/main/resources/db/migration/V1__assetops_schema.sql) is the executable schema.

## 1. Apply a migration

From the repository root with Docker Desktop running, use PowerShell.

```powershell
.\Start-Database.ps1
Set-Location backend
.\mvnw.cmd test
Set-Location ..
```

The first command checks PostgreSQL. Set-Location enters the Maven module. The test command loads Spring Boot with the configured database. Run it against the development database only. The final command returns to the repository root.

The Flyway starter initializes migration support. The PostgreSQL module supplies database-specific behavior. On Spring startup Flyway reads db/migration, checks recorded versions and applies pending SQL. V1 is the version and the text after the double underscore describes the change. Hibernate schema generation remains disabled.

The first run applied V1. The rerun verified its checksum and found the schema current. Future changes belong in a new migration such as V2__add_asset_model.sql. Editing a previously applied file can cause a validation error on another developer’s machine.

## 2. Understand the design

A primary key identifies a row independently of editable data. A foreign key requires its parent to exist. For example, deleting an asset that still has a ticket would leave the ticket without a device, so PostgreSQL rejects that deletion.

A ticket can have several assignments over time. Ending the old row and inserting a new one preserves both technicians. A unique index filtered by ended_at IS NULL applies uniqueness only to active rows. An ordinary unique index on ticket_id would prevent reassignment forever.

The tickets table answers “What is the status now?” History answers “Who changed what and when?” A note keeps the same state and requires text. Forward steps follow OPEN → ASSIGNED → IN_PROGRESS → RESOLVED → CLOSED. An index on user_id and created_at supports recent tickets for one employee. The asset_id index supports counting faults by device.

## 3. Inspect the result

Run this from the repository root.

```powershell
docker compose exec db psql -U assetops_local -d assetops
```

Inside psql run the following lines. Backslash commands are psql shortcuts. SQL statements end with a semicolon.

```sql
\dt
\d assignments
SELECT version, description, success FROM flyway_schema_history ORDER BY installed_rank;
SELECT t.id, a.serial_number, h.old_status, h.new_status, u.name, h.created_at
FROM tickets t
JOIN assets a ON a.id = t.asset_id
JOIN ticket_history h ON h.ticket_id = t.id
JOIN users u ON u.id = h.changed_by
ORDER BY t.id, h.created_at, h.id;
\q
```

Expect six application tables plus the migration log. The second command shows constraints and indexes. The first query verifies version 1. The join reconstructs the audit trail for a live demo. An empty result is normal before the application records tickets.

## 4. Read the tests

[SchemaTests](../backend/src/test/java/com/assetops/SchemaTests.java) creates temporary test records in real tables inside transactions. Spring rolls back those transactions after each test. Identity sequences can still advance, so IDs may have gaps. The migration itself persists.

The first run exposed a fixture bug. Both technicians had the same email. A generic duplicate-key assertion could have passed for the wrong reason. The corrected test creates the second technician before asserting failure and checks the specific assignment index name.

Seven tests passed including the Phase 2 JDBC check. The six schema cases cover case-insensitive email uniqueness, referenced asset protection, assignment uniqueness, reassignment, invalid history transitions and the ordered five-stage history with a note. These tests exercise SQL directly. Controller authorization and atomic service updates still require separate tests.

**Review exercise** — Explain why a foreign key to users cannot prove that a technician is authorized, and how you would handle two admins assigning the same ticket simultaneously.
