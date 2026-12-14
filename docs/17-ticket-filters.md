# Phase 17 · Find and review tickets

The queue separates the issue and equipment, priority, status and last update. The serial number distinguishes two devices with the same model name. The date is formatted in the browser's locale. Hover over it on desktop for the full timestamp. Narrow screens put the same information on multiple lines.

## Follow a filter change

1. Open **All tickets** as an administrator. Note the result count. It includes every matching page because the API returns totalElements.
2. Tab to **All priorities**. In Chrome, press Enter, Down and Enter to choose High. Check that the menu marks the selected option and the address includes priority=HIGH.
3. Choose **Open** from the status menu. Press Enter in the search field to apply a title, device or serial number. Inspect the request for /api/v1/tickets in the Network panel. The URL holds the applied search and filters. A new filter returns to the first page.
4. Use **Refresh** after a technician changes a ticket. It requests the current result set again. **Clear filters** removes all constraints, including the search text.
5. Open a matching ticket and use **Tickets** to return. Verify the original filters are restored. Try the equivalent category and status filters under **Assets**.

## Implementation notes

[Workspace](../frontend/src/features/Workspace.tsx) uses a shared native select for the three filters. The browser keeps responsibility for keyboard interaction and the open menu. [Collection styles](../frontend/src/features/collections.css) customize the picker in supporting browsers. Other browsers keep their own option menus. Priority bars and status dots supplement written labels.

A quick sequence of selections can arrive before React has rendered the previous URL. The change handler starts from the latest browser address, merges the new field and passes the result to React Router. This keeps the earlier selection when the second change arrives immediately.

[Employee test](../frontend/e2e/employee.spec.ts) verifies a three-filter search, clearing and reapplying the filters. [Handoff test](../frontend/e2e/handoff.spec.ts) checks the count after creating a ticket and verifies keyboard selection, priority filtering and refresh before the administrator assigns the ticket.
