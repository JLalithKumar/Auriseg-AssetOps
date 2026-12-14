# Phase 8 · React workspace and employee workflow

[Desktop sign-in](screenshots/sign-in-desktop.png) · [Mobile sign-in](screenshots/sign-in-mobile.png)

## 1. Start locally

Follow the [quick start](../README.md) for PostgreSQL and Spring Boot. Run these commands from a separate PowerShell terminal in the repository root.

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run dev
```

The first command enters the Vite project. The second installs the locked dependencies on a fresh checkout. The third starts the development server. Open http://127.0.0.1:5173/login and choose Create an account. Registration creates an employee and signs them in. An empty inventory is valid until assets have been added.

## 2. Trace the first request

Read [App.tsx](../frontend/src/App.tsx) from App to Gate. BrowserRouter reads the URL. QueryClientProvider shares cached results across screens. Gate requests GET /api/v1/auth/me. A 401 means the visitor has no authenticated session. A connection failure shows Retry. A valid profile unlocks the workspace. React uses the role to decide which links to show. Spring remains responsible for access control.

In [Auth.tsx](../frontend/src/features/Auth.tsx), React Hook Form tracks input and submission state. The Zod schema validates the email and applies registration rules separately from sign-in. The visibility button changes the input type without submitting the form.

The [API client](../frontend/src/lib/api.ts) uses relative paths. Vite proxies them to Spring Boot. The client obtains a CSRF token before each write, sends JSON for registration and form-encoded credentials for login, then handles the empty 204 response. The browser sends the session cookie automatically. The code does not save passwords or session IDs to local storage. When a session ends, the client clears cached business records and redirects to sign-in.

## 3. Follow a ticket through the UI

Open [Workspace.tsx](../frontend/src/features/Workspace.tsx). Collection stores submitted search terms, filters and page numbers in the URL. The same fields form the query key so each result set has its own cache entry. Changing a filter resets pagination. Category options load in pages of 100.

Select a device to fetch its details. An employee can report an issue on a non-retired asset. RequestForm submits the selected asset ID, title, description and priority. The server supplies the reporter and initial status. After creation, React navigates to the returned ticket ID. Reloading that URL fetches the stored history again.

The profile form submits only the edited display name. Updating the session cache refreshes the name in navigation. The account email remains the sign-in identifier.

## 4. Understand the visual system

Tailwind handles layout and spacing utilities. [index.css](../frontend/src/index.css) defines shared form states, status colours, responsive navigation and typography. [ui.tsx](../frontend/src/ui.tsx) provides shared labels, errors and loading feedback. The laptop and server illustration is inline SVG, and Manrope loads locally from the built bundle. At 820 pixels and below, navigation moves above the content and the sign-in form takes the full width.

## 5. Repeat the checks

Keep the API and Vite running. Open another PowerShell terminal in the frontend directory.

```powershell
npm.cmd run lint
npm.cmd run build
npm.cmd run test:e2e
```

Oxlint checks the source. The build runs strict TypeScript compilation and generates the production bundle in dist. The [Playwright test](../frontend/e2e/employee.spec.ts) uses installed Chrome, the local development database and the root .env. Use a dedicated development database. The test creates a uniquely named category, device and employee. It removes those records and their test ticket afterward. Database access belongs to the Node test runner only.

The test verifies protected navigation, short-password validation, registration, asset search and category filtering, details, ticket submission, history, mobile layout at 360 pixels, profile persistence, logout and repeat sign-in. The test does not cover the administrator or technician workflows.

**Review exercise** — Follow a registration request from the form to the security filter. Why does the client request a fresh CSRF token after login? What would happen if the same query key were reused for two different searches?
