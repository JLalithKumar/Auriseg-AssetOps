# Phase 16 · Interface review

## Choose an icon that describes the action

A plus suggests that clicking will create a record. The employee needs to locate existing equipment before reporting a fault. Both **Find an asset** links now use a magnifying glass. The admin's **Add asset** and **Add category** controls use a plus. The same rule applies to the category icons in [Workspace](../frontend/src/features/Workspace.tsx). A laptop and a server have different silhouettes, while the text identifies the exact category.

## Follow the state of the search

Type a serial number into the asset list and press Enter. Compare the address before and after submitting. React holds the text being edited in draft. The applied query and filters live in the URL, and the query key includes those values so each set of results is cached separately. **Clear filters** resets both the draft and the URL, including the page number. Opening an item and using the in-app back link restores the previous search.

## Read the dashboard and ticket history

[Dashboard](../frontend/src/features/Dashboard.tsx) uses the existing statistics endpoint. The bars show tickets created on each UTC day. A zero has no painted bar. A fully empty week gets an explanation. The ring and links count the current status of all visible tickets. A closed ticket still contributes to the ring even when the open count is zero.

The five-step tracker uses the current status returned by the API. It marks the current step with aria-current. The timeline below it uses the actual events. Reassignment and a progress note can result in seven events for five stages. The tracker never grants a permission or changes a ticket.

## Inspect the 3D artwork

Open the sign-in page in desktop Chrome and move the pointer across the equipment. [Equipment](../frontend/src/Equipment.tsx) loads the [Three.js scene](../frontend/src/equipmentScene.ts) only above 820 CSS pixels. The orthographic camera keeps parallel edges parallel. The laptop, server, keyboard and check mark use locally built geometry. Shared materials and shapes limit repeated allocations. Rendering stops once the model reaches its target angle.

The illustration is decorative. The form works while it loads, with the static SVG if WebGL is unavailable, and without the desktop panel on mobile. Reduced motion disables pointer movement. On sign-in the component disconnects its observer and releases renderer resources.

## Repeat the checks

Use the [demo setup](../README.md) and the [browser test instructions](10-integration.md). In the frontend folder, run npm.cmd run lint to check code rules and npm.cmd run build to type-check and produce production assets. The separate equipmentScene chunk lets the dashboard load without importing the renderer. The employee scenario checks clearing combined filters. The handoff scenario checks the selected queue, five tracker steps, seven history entries and the corresponding database changes.
