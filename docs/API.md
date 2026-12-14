# AssetOps API reference

Base URL for development is http://127.0.0.1:8081/api/v1. The unauthenticated health check is outside that prefix at GET /actuator/health.

## Run the collection

1. Follow the [demo startup](../README.md) and wait until the demo dashboard is available. Use a local development database.
2. Import [AssetOps.postman_collection.json](../postman/AssetOps.postman_collection.json) into Postman. Set demoPassword locally to the single line in .env.demo. Keep its shared value empty. Use the same host throughout and leave cookies enabled.
3. Run the entire collection in order, once. The folders share run variables. The collection uses AO-1001 and Karthik Raj from the seeded inventory. It creates one maintenance request and leaves it closed for inspection.
4. Expect 33 requests and 41 passing assertions. Inspect the final Verify history response. Use its data.ticket.id in the [database checks](07-tickets.md).

## Conventions

Successful JSON uses a data field. Creation returns 201, reads and updates return 200, and successful login, logout and deletion return 204 with an empty body. Errors use HTTP status and a problem body. Validation errors can include an errors map keyed by field. Expect 400 for invalid input, 401 for missing authentication, 403 for access or CSRF denial, 404 for missing records, and 409 for conflicts. Check the HTTP status before parsing any response.

Use GET /auth/csrf before a write and after changing authentication. Send data.token in the header named by data.headerName and retain the session cookie. Use JSON for request bodies except login. The [account walkthrough](05-authentication.md) covers the complete sequence.

Collection endpoints accept zero-based page, size from 1 to 100 (default 20), and q for search. Their data contains items, page, size, totalElements and totalPages. Replace {id} with a numeric ID.

### Account and dashboard

| Method and path | Access | Input or result |
| --- | --- | --- |
| GET /auth/csrf | Public | Token and header name |
| POST /auth/register | Public | name, email, password. Always creates an employee. |
| POST /auth/login | Public | Form URL encoded email and password |
| POST /auth/logout | Session | Ends session |
| GET /auth/me | Signed in | id, name, email, role |
| PATCH /users/profile | Signed in | name |
| GET /users/technicians | Admin | Search technicians by name |
| GET /dashboard/stats | Signed in | Role-scoped tickets, assets, daily and recurring counts. [Definitions](09-dashboards.md) |

### Inventory

| Method and path | Access | Input or result |
| --- | --- | --- |
| GET /assets | Employee, admin | q searches name, serial or location. Filter categoryId and status. |
| GET /assets/{id} | Employee, admin | Asset, category ID and name |
| POST /assets | Admin | name, serialNumber, location, categoryId, status |
| PUT /assets/{id} | Admin | Full asset body |
| DELETE /assets/{id} | Admin | Blocked for referenced assets |
| GET /categories | Employee, admin | Search by name |
| GET /categories/{id} | Employee, admin | Category details |
| POST /categories | Admin | name and optional description |
| PUT /categories/{id} | Admin | Replacement name and description |
| DELETE /categories/{id} | Admin | Blocked while assets use the category |

Asset status values are ACTIVE, MAINTENANCE and RETIRED. See [sample payloads](06-inventory.md).

### Maintenance

| Method and path | Access | Input or result |
| --- | --- | --- |
| GET /tickets | Signed in | Own, currently assigned or all tickets according to role. Filter status and priority. Search title, asset or serial. |
| POST /tickets | Employee | assetId, title, description, priority |
| GET /tickets/{id} | Owner, assigned technician, admin | ticket, description, location, technician, history |
| POST /tickets/{id}/assign | Admin | technicianId and version. Reassignment ends the previous assignment. |
| POST /tickets/{id}/notes | Assigned technician | notes and version |
| PATCH /tickets/{id}/status | Assigned technician or closing admin | status, version and optional notes |

Priority is LOW, MEDIUM or HIGH. The five stages are OPEN → ASSIGNED → IN_PROGRESS → RESOLVED → CLOSED. Use the latest data.ticket.version for each change. A 409 requires reloading the ticket and reviewing the current state. [Examples and SQL](07-tickets.md).
