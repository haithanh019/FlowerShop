# Backend Full Regression Gate – 5.13.7

Date: 2026-12-01 | Branch: develop | Scope: single-shop COD MVP

## Baseline and acceptance record

| Gate | Expected evidence | Actual |
|---|---|---|
| Previous release stages | 5.13.1–5.13.6 approved; deployment smoke checks | Pending |
| Source / index | HEAD, working tree reviewed, no private tracked config, secret history checked | Pending |
| Database preflight | FlowerShop_Test only; MARS off; pre-test schema/integrity SQL PASS | Pending |
| Restore | NuGet audit all direct/transitive, warnings as errors | Pending |
| Debug/Release build | Both configurations, strict warning gate | Pending |
| Backend final-audit suites | 6 + 3 + 5 + 6 + 3 + 17 = 40 cases | Pending |
| Notification suite | 75 cases | Pending |
| Repeated concurrency | 37 cases per iteration, default five iterations | Pending |
| Full suite Debug/Release | All discovered cases pass, same names/count, reviewed cases included | Pending |
| Release publish | API DLL/runtimeconfig present; no private config/key filenames; no known populated secret slots in base JSON | Pending |
| Database postflight | Both SQL audits PASS; module audits reviewed | Pending |
| Manual smoke | Development HTTPS live/ready, OpenAPI, OData, browser CORS as applicable | Pending |
| Acceptance decision | No unresolved blocking defects; record remaining deployment risks | Pending |

Evidence folder: __________________
Source commit / reviewed local diff: __________________
Debug/Release count: __________________
Reviewed by / date: __________________

## Focused concurrency inventory

| Class | Cases |
|---|---:|
| BackendPerformanceTests | 6 |
| AdditionalTransactionLockTests | 4 |
| CheckoutConcurrencyTests | 1 |
| CrossUserCheckoutConcurrencyHttpTests | 1 |
| VoucherCancellationConcurrencyTests | 8 |
| CodPaymentConcurrencyHttpTests | 1 |
| NotificationEventIntegrationTests | 6 |
| NotificationCommandServiceTests | 6 |
| NotificationLifecycleHttpTests | 4 |
| Total | 37 |

Repeated tests are regression checks, not a production load benchmark. SQL test fixtures write temporary data and perform cleanup; never run against a production/shared database. If a failure occurs, preserve TRX locally, review database integrity, fix source and rerun the entire gate with a fresh directory. Do not suppress failures or silently change expected counts. SQL scripts supplied in 5.13.2 remain authoritative pre/post checks; database emptiness cannot prove historical behavior. A zero-violation observation is limited to persisted rows and audited predicates.

## Publishing and secrets

The preceding Git ignore update protects local Production/Staging settings from accidental staging only when untracked. This package also sets CopyToPublishDirectory=Never for those JSON files in the API project. It does not modify local files or remote history. Use environment variables or deployment secret store; do not use Production JSON as a secret transport mechanism. Configure SQL, JWT, Cloudinary, explicit hosts, CORS and voucher flag externally; configure production logging externally if different from base settings. The filename guard and known-key check are narrow checks, not a full secret scanner; review tracked content, past commits and published configuration separately. A secret committed locally but not pushed still needs removal from history before pushing; if exposed, rotate it. Never upload raw TRX/logs or config containing sensitive information.

## Final gate boundaries

Full regression runs the existing solution test project; the script is intentionally pinned to the reviewed single test project and VSTest/TRX conventions. Revisit if the solution/test runner changes. Restore audits advisories available to the configured sources; no advisory is not proof of security. Production deployment remains unverified: host certificate, backup/restore, actual cloud storage, proxy topology, distributed rate limiting, operational monitoring, representative workload and release authorization are final acceptance items. No automatic Git commit/push, database migration, data repair or deployment occurs. The author could not execute PowerShell, .NET or SQL in the generation environment.
