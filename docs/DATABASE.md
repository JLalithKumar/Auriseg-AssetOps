# AssetOps database and ER diagram

[PostgreSQL schema](../backend/src/main/resources/db/migration/V1__assetops_schema.sql) · [Ticket activity migration](../backend/src/main/resources/db/migration/V2__ticket_activity_time.sql) · [Migration walkthrough](03-database.md)

Each line joins one parent to zero or more children. The two links between users and assignments represent different people. GitHub renders this Mermaid block as a diagram.

```mermaid
erDiagram
    categories ||--o{ assets : groups
    assets ||--o{ tickets : concerns
    users ||--o{ tickets : reports
    tickets ||--o{ assignments : receives
    users ||--o{ assignments : technician_id
    users ||--o{ assignments : assigned_by
    tickets ||--o{ ticket_history : records
    users ||--o{ ticket_history : changed_by
    users {
        bigint id PK
        varchar name
        varchar email UK
        varchar password_hash
        varchar role
        timestamptz created_at
    }
    categories {
        bigint id PK
        varchar name UK
        varchar description
    }
    assets {
        bigint id PK
        bigint category_id FK
        varchar name
        varchar serial_number UK
        varchar status
        varchar location
        timestamptz created_at
    }
    tickets {
        bigint id PK
        bigint user_id FK
        bigint asset_id FK
        varchar title
        text description
        varchar priority
        varchar status
        bigint version
        timestamptz updated_at
        timestamptz created_at
    }
    assignments {
        bigint id PK
        bigint ticket_id FK
        bigint technician_id FK
        bigint assigned_by FK
        timestamptz assigned_at
        timestamptz ended_at
    }
    ticket_history {
        bigint id PK
        bigint ticket_id FK
        bigint changed_by FK
        varchar old_status
        varchar new_status
        text notes
        timestamptz created_at
    }
```

## Data rules

- Email, category name and serial number are unique ignoring case. Foreign keys protect referenced records from deletion.
- Roles are EMPLOYEE, TECHNICIAN and ADMIN. Asset statuses are ACTIVE, MAINTENANCE and RETIRED. Ticket priorities are LOW, MEDIUM and HIGH.
- A ticket holds the current state. A history row represents creation, one forward step or a note at the same stage. Creation uses a null previous state. Only one opening is permitted per ticket.
- An assignment remains active until ended_at is set. The database prevents two active assignments per ticket even if two requests race.
- The application must check roles and ownership, verify the previous state, update the ticket and append its history in one transaction. The schema alone cannot establish the authenticated actor or guarantee a complete timeline. Use the version column for optimistic locking when mapping tickets.
- Timestamps represent instants. Sort history by created_at then id to break timestamp ties. Flyway owns a separate metadata table named flyway_schema_history.
