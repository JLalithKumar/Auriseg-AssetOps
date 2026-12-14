# Phase 6 · Asset and category APIs

## Exercise the endpoints

Use the [session guide](05-authentication.md) to sign in. Keep the session cookie and send the refreshed CSRF token on every write. Use the base URL http://127.0.0.1:8081/api/v1 with the updated backend running.

Employees and admins can browse both collections. Only admins can change them. Technicians will receive equipment details through their assigned tickets. Public registration creates employees. The integration tests create temporary admin accounts for write checks.

| Method | Path relative to the base URL | Result |
| --- | --- | --- |
| GET | /categories or /assets | 200 with a page |
| GET | /categories/{id} or /assets/{id} | 200 with one item |
| POST | /categories or /assets | 201 with the created item |
| PUT | /categories/{id} or /assets/{id} | 200 with the replacement |
| DELETE | /categories/{id} or /assets/{id} | 204 with an empty body |

1. In Postman choose raw JSON and POST a category. Save the returned data.id.

```json
{"name":"Laptop","description":"Portable computers"}
```

2. POST an asset. Replace 1 with the category ID from step 1. Save the asset ID.

```json
{
  "categoryId": 1,
  "name": "Engineering laptop",
  "serialNumber": "LAB-014",
  "location": "Second floor",
  "status": "ACTIVE"
}
```

3. GET /assets?q=lab&categoryId=1&status=ACTIVE&page=0&size=10 using the same category ID. Asset search checks name, serial number and location without regard to case. Filters combine with AND. Use GET /categories?q=lap to search category names.
4. GET /assets/{id} with the saved asset ID. PUT the full asset body with status changed to MAINTENANCE. The other allowed statuses are ACTIVE and RETIRED.
5. On disposable demo data, try deleting the category first. Expect 409 while an asset references it. Delete the test asset before deleting the test category. A ticket referencing an asset likewise blocks deletion. Retire such assets to preserve history.

## Follow the code

- SecurityConfig checks the HTTP method and role before a controller handles the request. A session alone does not grant write access.
- AssetController validates input. Name, serial number and location must contain text. The category ID must be positive. AssetService then checks that the category exists.
- AssetRepository binds the search values to query parameters. LOCATE treats percent and underscore as literal characters. The category entity graph fetches related category data for the page. Sorting by name then ID keeps ties deterministic.
- PageData exposes items, page, size, totalElements and totalPages under data. Pages start at zero. The default size is 20 and the allowed range is 1 to 100.
- The service maps managed entities to response records inside the transaction. PUT replaces all editable fields. A flush sends pending SQL to PostgreSQL so conflicts are detected before the response returns.
- The unique indexes enforce case-insensitive serial numbers and category names even when two requests arrive together. Foreign keys protect linked records. The exception handler returns 409 without disclosing SQL.

## Run the verification

With PostgreSQL running, open PowerShell at the repository root.

```powershell
Set-Location backend
.\mvnw.cmd "-Dtest=InventoryTests" test
.\mvnw.cmd test
```

The first Maven command runs the inventory scenarios alone. The second runs the whole backend suite. [InventoryTests](../backend/src/test/java/com/assetops/InventoryTests.java) exercises the security filters, controllers, services and database in transactions that roll back.

Use the status code to narrow a failure. Check input for 400, login for 401, role and CSRF token for 403, record IDs for 404, and uniqueness or existing references for 409.

**Review exercise** — Explain why checking serial availability before insertion cannot replace the unique index. Then describe how you would present a blocked delete to an admin without losing the asset history.

**Testing detail** — The test suite uses one rollback transaction per scenario. Hibernate could still see the previous request's managed asset when deleting its category, raising an in-memory relationship error before PostgreSQL received the delete. The request helper flushes pending changes and clears the persistence context between calls. This preserves the rows for the next query while making each call reload its own objects.
