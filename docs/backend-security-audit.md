# 5.13.3 — Backend Security & Authorization Audit

Reviewed source: FlowerShop `develop` as retrieved on 2026-12-01. Runtime acceptance is pending. This is a source review and regression package, not a penetration-test report or a certification of production security.

## Reviewed baseline and changes

- JWT issuer uses HS256 and 15-minute tokens; verifier checks issuer, audience, signature, expiry, with 30-second skew, disables inbound claim mapping and detailed JWT errors. Pin `ValidAlgorithms` to HS256. This is intentionally incompatible with alternate signing algorithms; no current token issuer change.
- JWT validation already queries the account's current role and active flag. Reject empty GUID and anything other than one subject and one role with an exact Customer/Admin value before querying. This guards against ambiguous claims, including a role array expanding to multiple claims. The check is per request, not atomic revocation of operations already in flight.
- Cart HTTP access previously allowed any authenticated account. Restrict it to Customer, consistent with checkout and other customer endpoints. This is an intentional contract tightening: a valid Admin token now receives 403 on cart routes. The internal cart service contract is unchanged; this is an HTTP authorization boundary, not a new service-level role check.
- Add successful-response no-store metadata to auth and cart controllers. Existing profile/voucher/review/notification cache controls are preserved. This does not promise no-store on every middleware/error response or every other private endpoint.
- No change to JWT key, login expiration, DTOs, database, migrations, route templates, DI registrations, OData query behavior or business transactions.
- Current appsettings.json contains no configured connection string, JWT signing key or Cloudinary secret in the inspected baseline. .gitignore excludes common local configuration files. This is not a scan of Git history, all commits, all files or deployed secrets. Never publish connection strings, tokens or signing keys.

## Reviewed controller authorization inventory

| Access | Controller actions |
|---|---:|
| Customer | 27 |
| Admin | 27 |
| Public | 9 |
| Total | 63 |

Public: Auth login/register (2), ProductReviews page/summary (2), ProductImages GetPublic (1), OData Products list/detail (2), OData Categories list/detail (2). Public OData uses implicit anonymous access under the present configuration. Other ProductImages actions are Admin only. Controller inventory excludes framework-generated metadata, OpenAPI, middleware endpoints, and routes added in future. Static reflection and actual HTTP denial checks complement each other; neither is a full route-discovery or penetration-testing system.

## Regression plan

`BackendSecurityTests` has 5 Facts:

1. Controller authorization inventory: reviewed 22 controllers, 63 actions, explicit public exceptions, exact role metadata for protected actions. New controller/action changes intentionally require review of the baseline.
2. 54 protected route/method pairs: anonymous 401 and wrong valid role 403 (108 checks), including multipart upload and OData admin list/detail. No real upload or mutation is requested.
3. JWT: valid control token accepted; malformed, wrong signature, alternate algorithm, unsigned, wrong issuer/audience, expired/future, missing/invalid/empty/unknown subject, missing/wrong/unknown role, multiple role/subject claims rejected. Duplicate role also checked against an admin endpoint.
4. Role change/deactivation: old tokens rejected on later requests; new role cannot use customer-only cart.
5. Real login and normal token remain usable, auth/cart successful responses no-store; anonymous public catalog and authorized admin catalog remain available.

The tests create synthetic users in the isolated `FlowerShop_Test` DB using the existing TestApiFactory. JWT signing for invalid cases uses the ephemeral test host configuration only, not any production secret. Cleanup targets only test-created IDs. No additional dependencies. Tests 2–5 require SQL Server; test 1 is static reflection. Run focused tests and full solution regression. Existing registration, cart/checkout/order, profile/address, product/image, voucher/review/notification tests remain essential for IDOR, mass assignment, validation and sensitive data contracts. The new suite does not replace them.

## Remaining production security gates

- No global deny-by-default/fallback policy added here: doing so requires explicitly classifying public catalog and framework endpoints. Keep route inventory and role tests updated whenever endpoints change.
- 5.13.4: abuse and query cost review, OData/page workload, concurrent behavior, resource limits. Current login/register rate limits are per-IP and per-process; forwarded IP handling, shared limiting for multi-instance deployments and limits on other expensive operations remain deployment decisions.
- 5.13.5: verify FE renders content as text, safe notification links, token storage, 401/403 handling, and DTO/API contracts. No claim of FE XSS/CSRF security yet.
- 5.13.6: production HTTPS and trusted proxy/HSTS policy, CORS exact allowlist, cache policy for all sensitive endpoints, request limits, secure logging and exception responses, secret management/rotation, deployment access and least-privilege DB account. Review Cloudinary trust boundary: file signature/MIME/size checks are not complete content decoding or malware screening.
- Dependency audit from the current restored graph: `dotnet list FlowerShop.slnx package --vulnerable --include-transitive`. Requires NuGet vulnerability data availability. Investigate warnings/results; no assertion that installed packages are vulnerability-free. Do not upgrade packages without compatibility/regression review.
- Existing global exception handler sanitizes unique constraint errors, but error/log redaction and production infrastructure still require review. Missing/inactive account checks do not prove protection from all authorization races. No token refresh/revocation store added; short-lived access tokens and per-request account revalidation are the current design.

## Sign-off (complete on local environment)

- [ ] Reviewed local diff; no accidental changes or secrets.
- [ ] Strict build with warnings as errors.
- [ ] BackendSecurityTests: 5/5 passed; review route and JWT checks.
- [ ] Existing Auth, Cart and all module regressions passed.
- [ ] Vulnerability scan performed; findings documented and assigned for resolution before release.
- [ ] Deferred production gates recorded.
- [ ] Commit/source SHA and runtime evidence recorded.

Do not equate a passed focused test suite with production readiness. No build, SQL Server test, live attack test, dependency vulnerability scan or deployed environment check was executed during package generation.
