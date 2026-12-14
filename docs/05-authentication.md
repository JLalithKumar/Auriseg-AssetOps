# Phase 5 · Authentication and profiles

## Follow a session

Start PostgreSQL and run the updated backend from the backend directory with .\mvnw.cmd spring-boot:run. If an older development server is running, stop it in its own terminal first. In Postman use http://127.0.0.1:8081/api/v1 as the base URL. Keep cookies enabled and use the same host throughout.

| Step | Method and path | Body or action | Expected result |
| --- | --- | --- | --- |
| 1 | GET /auth/csrf | Save data.token and use data.headerName as its header on writes | 200 and a session cookie |
| 2 | POST /auth/register | JSON with name, email and password | 201 with employee profile |
| 3 | POST /auth/login | Form URL encoded email and password | 204 and a rotated session cookie |
| 4 | GET /auth/csrf | Replace the token after login | 200 |
| 5 | GET /auth/me | Send the session cookie | 200 with id, name, email and role |
| 6 | PATCH /users/profile | JSON with name only, plus the token header | 200 with updated profile |
| 7 | POST /auth/logout | Send the token header | 204 |
| 8 | GET /auth/me | Try the previous session | 401 |

Get a new CSRF token before another login. Registration does not automatically sign in. Use a unique development email and a disposable password of at least 12 characters and at most 72 UTF-8 bytes. The API accepts only name changes for now. Email is the login identifier. No public request can choose an account role.

## Read the implementation

1. Start at SecurityConfig. Requests cross the security filters before reaching MVC. Spring handles form login and logout in those filters. This is why the login body is form encoded while registration uses JSON. A 204 response has no body.
2. AccountController validates the request. AccountService chooses EMPLOYEE and hashes the password with BCrypt cost 12 before saving. The database prevents duplicate emails. UserProfile selects only public fields.
3. Login looks up the normalized email and checks the submitted password against the hash. The session stores authentication on the server. The browser holds an HttpOnly cookie named ASSETOPS_SESSION. Its idle timeout is 30 minutes. The local HTTP configuration defaults Secure to false. Set SESSION_COOKIE_SECURE=true for HTTPS deployment.
4. The server derives the profile owner from Principal. A transaction tracks the name change and flushes it when the service returns. A different user ID or role in the input cannot redirect the update.
5. The admin, employee and technician path prefixes require matching roles. The test-only check routes exercise these rules. Later ticket services must also verify ownership or active assignment before accessing specific records.
6. CSRF checks apply to writes including login and logout. The client reads a token from the session-backed endpoint and sends it as a request header. See [Spring Security CSRF guidance](https://docs.spring.io/spring-security/reference/servlet/exploits/csrf.html).

## Verify the contract

Run .\mvnw.cmd test from backend with the development database available. AuthenticationTests uses MockMvc and rolled-back transactions. SessionHttpTests uses a real HTTP client, a random local port and a generated test account removed in a finally block. Neither test creates permanent demo credentials.

Expected errors include 400 for invalid registration data, 401 for missing or invalid authentication, 403 for missing CSRF protection or a forbidden role, and 409 for conflicting records.

**Debugging exercise** — Compare a mock request with a browser returning a session cookie. The mock must indicate that its requested session ID is valid for the rotation check to represent the real login flow. Explain why a successful login needs a fresh CSRF token and why the frontend must not parse a 204 response as JSON.
