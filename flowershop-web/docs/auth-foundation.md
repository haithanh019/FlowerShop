# 6.4.1 — Auth Service & Validation Schema

Backend baseline: `e918748f66704772cc4dbf4e3cdde8353b29c2e8`.

Sources: `FlowerShop.Application/DTOs/Auth/`, `Validators/NormalizedEmailAttribute.cs`, `Services/AuthService.cs`, `FlowerShop.API/Controllers/AuthController.cs`, `Authentication/JwtTokenService.cs`, and `ExceptionHandlers/ApiExceptionHandler.cs`.

Install in `flowershop-web`:

```sh
npm install -E zod@4 react-hook-form@7 @hookform/resolvers@5
npm run format
npm run check
npm run test -- tests/unit/auth-schema.test.js tests/unit/auth-resolver.test.js tests/integration/auth-service.test.js
npm run verify
```

Commit package.json and package-lock.json. No backend changes.

## Contract

- Register POST `/api/auth/register`, 201, fullName (trimmed 2–150 UTF-16 code units), email (trimmed, max 256), password (8–128, not blank), confirmPassword (required, exact match). Login POST `/api/auth/login`, 200, email and nonblank password without registration length restrictions.
- Email validation approximates the permissive .NET EmailAddressAttribute, not a stricter RFC/email delivery validator. JS Unicode trimming and lowercasing can differ from .NET invariant casing for edge cases. Backend remains authoritative; passwords are never transformed.
- Strict objects reject additional properties, including server-owned role and account flags. DTO field names use camelCase. Zod resolver errors are localized. Service validates inputs again and converts issues into safe generic field errors; never log credentials or Zod input details.
- `getAuthService()` is a server-only entry point. `auth-service-core.js` is dependency-injected for tests and must not be imported into client UI. No route handlers or server actions are added here. `login` returns a server-side DTO with accessToken, expiresAtUtc and tokenType; never serialize it to a Client Component, response, cache or log. JWT compact shape and UTC date are checked, not signature, claims or current expiration; actual session trust and expiry handling belong to 6.4.4. Registration returns only the four safe account DTO fields and does not sign in.
- `EMAIL_ALREADY_REGISTERED` is mapped only for HTTP 409. Existing ApiError normalization preserves 401 invalid credentials, validation field allowlists, retry-after, and transport errors. Unknown errors and malformed successes are not successful registrations/logins.
- No automatic retry, auth cache, storage, session cookie, refresh token, CSRF implementation or protected route exposure. Registration/Login pages remain placeholders. Before exposing auth POSTs to browsers, use dedicated same-origin handlers and review request limits, Origin/CSRF protections, rate limiting and safe errors. Do not expose raw JWT to the browser. Backend is responsible for authorization.

## Test scope

New schema, resolver and mocked transport tests do not require a running backend. They cover normalization, field limits, strict input, response projection, status handling, cancellation, and error sanitization. Existing offline regression and Playwright gate must still pass. Live authentication tests and session tests are deferred until secure browser integration. No real account is created in these tests.
