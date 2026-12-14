# Phase 12 · Running an API demonstration

The [endpoint reference](API.md) lists all 24 application routes. The [Postman collection](../postman/AssetOps.postman_collection.json) demonstrates the main workflow. The browser tests cover registration and inventory administration separately.

## Follow the variables

- baseUrl points to the backend, including /api/v1. demoPassword is intentionally empty in Git. Set a local value in Postman for the demo only.
- The CSRF response supplies a fresh token. The cookie jar retains the session. Login uses form data and the remaining writes use JSON.
- The asset search supplies assetId. Creation returns ticketId and version. The administrator selects a technician by name to obtain techId.
- After each change, the response script verifies the expected status and saves the new version. The next request supplies that version.
- The final history contains six rows. The separate diagnostic note leaves the status IN_PROGRESS. The browser handoff adds reassignment, so it has seven rows.

## Verification

Newman ran the exported collection against the clean-build server. All 33 requests completed and all 41 checks passed. The run used a separate database and left one closed example ticket there. The shared collection contains no password or fixed ticket ID.

**Interview exercise** — Explain why a 204 response must be handled before parsing JSON, why another login requires a new CSRF token, and how the version field prevents a stale assignment decision.
