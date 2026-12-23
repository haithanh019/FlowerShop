# 5.13.6 – Production Configuration & Deployment Readiness

Reviewed baseline: develop, 2026-12-01. Scope: application startup, browser integration, health probes and a direct-HTTPS deployment baseline. No hosting provider, domain, deployment credentials or production database have been selected. This is a release preparation package, not an actual deployment or production security certification.

## Changes

- Program: validate deployment settings, configure named CORS policy, enable HSTS for deployed environments, retain HTTPS redirect and existing auth/rate-limit/exception pipeline. OpenAPI remains Development-only. Two infrastructure health routes are not Controller actions; the 63-action API contract remains intact.
- DeploymentSettings: validates connection configuration, canonical origins and explicit rollout. For environments other than Development and Testing (including Staging and Production), require explicit AllowedHosts, SQL encryption and certificate verification, non-test database, MARS off, Cloudinary values and an explicit voucher setting. Existing JWT extension still requires issuer, audience and >=32 UTF-8 key bytes and HS256. Length is not entropy; generate a high-entropy random key via a secret manager. These checks do not verify actual credentials, certificate trust, database permissions or Cloudinary connectivity.
- DatabaseReadinessCheck: real SQL connection + exact applied migration sequence, 5-second EF command timeout, 10-second health registration cancellation budget (not a guaranteed hard wall-clock timeout). No automatic migrations. Does not verify actual schema constraints or data integrity; retain 5.13.2 audits. No Cloudinary network calls in health check.
- Publish: API project excludes Development/local settings, secrets.json and .env patterns from publish output. Check the fresh artifact; these patterns do not guarantee arbitrary secret files or other configuration files are clean. No package/reference versions changed.
- App settings: production suppresses routine EF database-command logs. Keep sensitive-data logging disabled. Externalize logging retention, access controls, redaction and alerts; don't log auth headers or secrets.
- CORS: exact allowlist, no credentialed CORS, methods GET/POST/PUT/PATCH/DELETE/OPTIONS, reviewed headers, expose Location/Retry-After/OData-Version/WWW-Authenticate if present. Missing list means deny cross-origin browser access; same-origin requests still work. CORS is not authorization. Do not configure a wildcard or a URL with a trailing slash/path. Use HTTPS origins in deployed environments.
- Voucher rollout: API composition root overrides the existing Application singleton only when explicit config exists; Development/Testing without config retain current default. Changing the flag requires restart. False stops NEW voucher redemption; replay/cancellation remain available. Prior voucher release gate inspects the historical source default; it is not proof of deployed effective configuration. Check environment value and test effective behavior separately. Do not set conflicting env overrides when running historical tests.

## Configuration keys (inject into hosting environment, never commit real values)

| Environment key | Example/meaning |
|---|---|
| ASPNETCORE_ENVIRONMENT | Production (or Staging) |
| AllowedHosts | api.example.invalid (semicolon-separated exact DNS hosts, no scheme/port/wildcard) |
| ConnectionStrings__DefaultConnection | SQL connection string; database other than FlowerShop_Test, Encrypt=True, TrustServerCertificate=False, MultipleActiveResultSets=False |
| Jwt__Issuer | stable intended issuer |
| Jwt__Audience | stable intended audience |
| Jwt__Key | high-entropy secret, at least 32 UTF-8 bytes |
| Cloudinary__CloudName | real environment account |
| Cloudinary__ApiKey | secret store value |
| Cloudinary__ApiSecret | secret store value |
| Checkout__VoucherRedemptionEnabled | true or false (explicit); choose false for conservative initial deployment if not yet approved |
| PayOS__ClientId, PayOS__ApiKey, PayOS__ChecksumKey | payOS keys, all three or none. Without them customers can only pay COD |
| PayOS__BaseUrl | optional, defaults to https://api-merchant.payos.vn |
| WebApp__BaseUrl | address of the website, e.g. https://shop.example.invalid. Customers return there after paying and open it from mails. appsettings.json has the local address; deployment with payOS, mail or Telegram needs an HTTPS one |
| EmailSettings__SmtpHost, EmailSettings__SmtpPort, EmailSettings__SmtpUser, EmailSettings__SmtpPass | mail server, required for deployment. Elsewhere all four or none. TLS is always used (465 from the start, other ports with STARTTLS). Gmail needs an app password. Without them mails wait in OutboxMessages for up to two days |
| EmailSettings__FromAddress | optional sender, defaults to SmtpUser |
| Telegram__BotToken, Telegram__ChatId | notices for the shop's staff, both or none: token from BotFather and the number of one private group with the bot in it. Notices hold the order code, total, status and an admin link, never names, phone numbers or addresses |
| Proxy__TrustedAddresses__0, Proxy__TrustedAddresses__1, … | addresses or networks of the website's servers, e.g. 10.0.0.4 or 10.0.0.0/24. Required for deployment. Only they may name the customer's address in X-Forwarded-For; the sign-in limits count per address. Development trusts the local computer |
| Shipping__Province | the only province with delivery, by its name before the merger of 2025. appsettings.json has Tỉnh Quảng Bình; an empty value stops the start |
| Shipping__Fee | delivery fee, whole VND; 0 for free delivery. appsettings.json has the shop's fee, 30000 |
| Shipping__Tiers__0__From, Shipping__Tiers__0__Fee, … | lower fees for larger orders, by the subtotal before the discount. appsettings.json has 15000 from 500000 and 0 from 1000000. Each tier needs a higher From and a lower Fee than the one before. Edit the list in appsettings.json; an override from the environment replaces single values, not the whole list |
| Cors__AllowedOrigins__0 | https://shop.example.invalid (optional for same-origin) |
| Cors__AllowedOrigins__1 | https://admin.example.invalid (only if a distinct origin actually exists) |

Examples use reserved .invalid names; replace them. For Development use a trusted local HTTPS API profile and configure local FE origin (e.g. http://localhost:3000) only if needed. Use user secrets or environment variables outside git. For Testing use FLOWERSHOP_TEST_CONNECTION_STRING and never point at production; avoid setting deployment overrides globally. For Staging set its own logging policy and isolated database/secrets. The base appsettings AllowedHosts wildcard remains for local compatibility; startup rejects it in deployed environments. Never use Testing or Development to bypass production validation.

Register `https://<API address>/api/payments/payos/webhook` as the webhook of the payment channel on my.payos.vn. Without it, payments are found when the customer opens the order page.

## Deployment baseline

1. Confirm strict build, dependency vulnerability audit, all regression tests, DB schema and integrity audits. The current package versions are retained; upgrade only after reviewing advisories and compatibility. The current SDK-default C# language version is unchanged; pin a language version only after an explicit compatibility decision.
2. Choose a hosting provider, a production SQL database, distinct least-privilege runtime/migration identities, a real DNS name, certificate and secret manager. Direct HTTPS Kestrel hosting is the chosen baseline for this package. Configure certificate and HTTPS listening endpoint via host settings, not repo. Do not use a development certificate in production. X-Forwarded-For is accepted only from Proxy__TrustedAddresses, one step back; X-Forwarded-Proto and X-Forwarded-Host are never used. If TLS ends before the API, add correct scheme handling BEFORE enabling traffic; enforce TLS/HSTS at the appropriate boundary. Do not blindly forward user-controlled headers. The in-process limits are per instance; use a reviewed edge/distributed limit for multi-instance production.
3. Create migration SQL via EF tooling with appropriate local design-time config; review and archive it. Back up target DB, test restore, and apply through migration identity in a controlled window. No automatic database migrations on app startup; runtime identity must not have unnecessary DDL permissions. Readiness requires exact migration IDs, but no check substitutes for an actual schema audit. Test-only SQL scripts from previous gates MUST NOT be pointed at production; use a separately reviewed read-only production audit.
4. Publish from repo root: `dotnet publish FlowerShop.API/FlowerShop.API.csproj -c Release -o "$env:TEMP/FlowerShop-Publish"`. Prefer a fresh unique output path. Use a runtime compatible with net10.0. Configure service identity, TLS, environment variables/secrets, restart policy and log retention at host. Do not bundle production credentials or test DB connection string in output. This command does not deploy to a server.
5. Smoke test from permitted network on HTTPS (curl/browser/probe, no certificate bypass): GET /health/live and /health/ready. Expect 200/Healthy, not details; readiness returns 503/Unhealthy if DB/migration check fails. Use liveness for process health and readiness to gate traffic, not repeated restarts during DB failure. Restrict probes to trusted monitoring/internal networks at the host/edge; the paths are anonymous by design and must not expose exception details. Verify OpenAPI is 404 outside Development. Verify legitimate FE preflight and rejection of other origins; check login/role, catalog, image storage with authorized controlled test resources. Do not run integration fixtures or destructive smoke tests against production.
6. Verify HSTS header on HTTPS deployed request (localhost is excluded by default). Verify actual TLS, host filtering, proxy boundaries, SQL cert trust, runtime permissions, sanitized logs, error handling, backup/restore and monitoring. Record deployed commit, configuration key names only (never values), migration IDs, artifact hash and operator. Roll back application only after verifying compatibility with the migrated DB; never automatically drop schema or erase data. For voucher incident set flag false and restart after reviewing config and change control.

## Local acceptance

- Strict build; run BackendDeploymentTests. Pure configuration tests do not access DB; HTTP health/preflight tests use existing isolated test host and DB. Forced unhealthy check simulates a failed readiness dependency, not an actual outage. Preflight test installs test-only CORS policy to verify middleware; the real deployed environment and certificate must still be tested separately.
- Run full regression with no external rollout overrides. 
- Publish Release build locally and inspect output; do not run with Production until configuration and certificate are supplied. Manual production acceptance remains pending until real infrastructure is selected.

Reference: https://learn.microsoft.com/en-us/aspnet/core/host-and-deploy/health-checks?view=aspnetcore-10.0 ; https://learn.microsoft.com/en-us/dotnet/api/microsoft.data.sqlclient.sqlconnectionstringbuilder.encrypt
