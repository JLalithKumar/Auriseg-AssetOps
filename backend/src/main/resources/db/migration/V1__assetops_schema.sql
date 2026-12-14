CREATE TABLE users (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name varchar(120) NOT NULL CHECK (btrim(name) <> ''),
    email varchar(254) NOT NULL CHECK (email = btrim(email) AND email <> ''),
    password_hash varchar(255) NOT NULL CHECK (btrim(password_hash) <> ''),
    role varchar(20) NOT NULL DEFAULT 'EMPLOYEE'
        CHECK (role IN ('EMPLOYEE','TECHNICIAN','ADMIN')),
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_email_unique ON users (lower(email));
CREATE INDEX users_role_name ON users (role, name);

CREATE TABLE categories (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name varchar(80) NOT NULL CHECK (name = btrim(name) AND name <> ''),
    description varchar(500)
);
CREATE UNIQUE INDEX categories_name_unique ON categories (lower(name));

CREATE TABLE assets (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    category_id bigint NOT NULL REFERENCES categories(id),
    name varchar(150) NOT NULL CHECK (btrim(name) <> ''),
    serial_number varchar(100) NOT NULL CHECK (serial_number = btrim(serial_number) AND serial_number <> ''),
    status varchar(20) NOT NULL DEFAULT 'ACTIVE'
        CHECK (status IN ('ACTIVE','MAINTENANCE','RETIRED')),
    location varchar(150) NOT NULL CHECK (btrim(location) <> ''),
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX assets_serial_unique ON assets (lower(serial_number));
CREATE INDEX assets_category_status ON assets (category_id, status);

CREATE TABLE tickets (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id bigint NOT NULL REFERENCES users(id),
    asset_id bigint NOT NULL REFERENCES assets(id),
    title varchar(160) NOT NULL CHECK (btrim(title) <> ''),
    description text NOT NULL CHECK (length(btrim(description)) > 0 AND length(description) <= 5000),
    priority varchar(10) NOT NULL DEFAULT 'MEDIUM' CHECK (priority IN ('LOW','MEDIUM','HIGH')),
    status varchar(20) NOT NULL DEFAULT 'OPEN'
        CHECK (status IN ('OPEN','ASSIGNED','IN_PROGRESS','RESOLVED','CLOSED')),
    version bigint NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX tickets_owner_recent ON tickets (user_id, created_at DESC);
CREATE INDEX tickets_asset ON tickets (asset_id);
CREATE INDEX tickets_status_recent ON tickets (status, created_at DESC);

CREATE TABLE assignments (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    ticket_id bigint NOT NULL REFERENCES tickets(id),
    technician_id bigint NOT NULL REFERENCES users(id),
    assigned_by bigint NOT NULL REFERENCES users(id),
    assigned_at timestamptz NOT NULL DEFAULT now(),
    ended_at timestamptz,
    CHECK (ended_at IS NULL OR ended_at >= assigned_at)
);
CREATE UNIQUE INDEX assignments_one_active ON assignments (ticket_id) WHERE ended_at IS NULL;
CREATE INDEX assignments_tech_active ON assignments (technician_id, ticket_id) WHERE ended_at IS NULL;
CREATE INDEX assignments_timeline ON assignments (ticket_id, assigned_at);

CREATE TABLE ticket_history (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    ticket_id bigint NOT NULL REFERENCES tickets(id),
    changed_by bigint NOT NULL REFERENCES users(id),
    old_status varchar(20),
    new_status varchar(20) NOT NULL,
    notes text CHECK (length(btrim(notes)) > 0 AND length(notes) <= 5000),
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT valid_history_event CHECK (
        (old_status IS NULL AND new_status = 'OPEN') OR
        (old_status IS NOT NULL AND (
            (old_status, new_status) IN (('OPEN','ASSIGNED'),('ASSIGNED','IN_PROGRESS'),
                ('IN_PROGRESS','RESOLVED'),('RESOLVED','CLOSED')) OR
            (old_status = new_status AND notes IS NOT NULL AND
                new_status IN ('OPEN','ASSIGNED','IN_PROGRESS','RESOLVED','CLOSED'))
        ))
    )
);
CREATE UNIQUE INDEX history_one_opening ON ticket_history (ticket_id) WHERE old_status IS NULL;
CREATE INDEX history_timeline ON ticket_history (ticket_id, created_at, id);
