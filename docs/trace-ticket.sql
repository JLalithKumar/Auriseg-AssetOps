-- Run with psql -v ticket_id=123 -f docs/trace-ticket.sql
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
