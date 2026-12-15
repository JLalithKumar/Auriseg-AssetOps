-- Run with psql -X -v account_id=... -v account_email=... -f first-admin.sql
-- Confirm ownership outside this script before provisioning a privileged identity.
\set ON_ERROR_STOP on
BEGIN;
SET LOCAL lock_timeout = '5s';
LOCK TABLE users IN SHARE ROW EXCLUSIVE MODE;
WITH promoted AS (
    UPDATE users SET role = 'ADMIN'
    WHERE id = :'account_id'::bigint AND lower(email) = lower(:'account_email')
      AND role = 'EMPLOYEE'
      AND NOT EXISTS (SELECT 1 FROM users WHERE role = 'ADMIN')
    RETURNING id
)
INSERT INTO user_role_history(user_id, previous_role, new_role)
SELECT id, 'EMPLOYEE', 'ADMIN' FROM promoted
RETURNING user_id AS first_admin_id
\gset
COMMIT;
\echo First administrator created for user :first_admin_id
