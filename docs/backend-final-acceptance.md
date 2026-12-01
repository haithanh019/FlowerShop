# FlowerShop — Final Backend Acceptance & Release (5.13.8)

Date: 2026-12-01 | Branch: develop | Proposed release: v1.0.0-backend-mvp (optional, after sign-off)

## Decision

Runtime and publish gate **PASS, reported by the project owner**. The final 5.13.7 console output records 597/597 Release tests passing, no failures/skips, 53-second Release test run, and a successful runtime and publish gate for 597 cases in each configuration. The gate checks the exact Debug/Release test-name inventory. These are 597 distinct discovered cases per configuration, not 1,194 different test cases. The report is not independent access to the local TRX files. Final local acceptance remains conditional on the manual checks below. Production deployment is not approved by this record.

Remote develop observed at d6dc40718d30469d63fd3a25c8573b4ae7238641. The subsequent SQL connectivity preflight fix was supplied separately and is not present in that remote revision. Review and commit the actual tested local diff, including that fix, before assigning a release tag. Inspect source-state.txt in the local evidence directory; HEAD alone is not sufficient to identify a dirty working tree. No remote modification, deployment, or tag has been performed by the assistant.

## MVP scope frozen for frontend handoff

| Module | Accepted implementation scope |
|---|---|
| Auth & authorization | Register/login, short-lived HS256 JWT, role and active-account validation |
| Profile & address | Customer profile, address CRUD/default selection, ownership |
| Catalog | Category/product, read-only OData catalog, admin mutations, stock, Cloudinary image management |
| Cart | Customer-only cart CRUD; batched reads |
| Checkout | COD only, server-authoritative totals, idempotent request ID, stock and voucher validation |
| Orders & payments | Customer history/detail/cancel; admin fulfillment, COD confirmation, cancellation |
| Vouchers | Admin terms/status, customer availability/preview, checkout redemption and cancellation restoration |
| Reviews | Eligible delivered order items, customer content, admin moderation, public rating |
| Notifications | Order/COD lifecycle events, customer list/count/read/read-all |
| Deployment preparation | HTTPS/HSTS, CORS, health endpoints, startup validation, secret-safe publish |

63 controller actions (57 REST, 6 OData), plus two infrastructure health endpoints. 13 application tables, five reviewed migrations. No new database schema or business code is introduced by 5.13.8.

## Acceptance record (complete locally; never commit secrets or raw reports)

| Gate | Evidence / disposition |
|---|---|
| Architecture/security/performance/contract/deployment tests | Reported runtime gate PASS (40 combined cases) |
| Notification suite | Reported runtime gate PASS (75 cases) |
| Concurrency | Reported runtime gate PASS (37 per iteration; default 5 iterations) |
| Full Debug + Release | Reported 597/597 each; zero fail/skip |
| Strict restore/build and publish | Reported runtime and publish gate PASS |
| Offline evidence verifier | Pending local execution |
| Test DB pre/post SQL audits | Pending confirmation; use existing approved scripts |
| Git tracked files and history | Pending review; gate checked filenames, not all historical content |
| Local smoke (Development) | Pending confirmation |
| Source and release artifact identity | Pending owner review of source-state and local diff |
| Final MVP acceptance | Pending owner sign-off |

Record locally: evidence directory, tested source SHA and reviewed diff, final commit SHA, API DLL SHA256 (not full artifact hash), date, SQL audit outcomes, manual smoke results, history review, owner decision. Do not paste connection strings, tokens, sensitive logs or raw TRX into GitHub. If the pre-test audit was not run before the successful gate, do not backdate it: run the pre-audit, then gate and post-audit in order. If executable code changes after the successful run, rerun the gate. Documentation-only changes and this offline verifier do not alter API runtime, but review the diff before relying on old evidence.

## Local manual gates

1. Stop API and other test writers. In SSMS verify DB_NAME() = FlowerShop_Test. Run scripts/backend-schema-verify.sql and scripts/backend-data-integrity-audit.sql, require both final PASS results. Preserve pre-test evidence if available; otherwise repeat the sequence as noted above. Do not point these test-only scripts at real production.
2. Run scripts/verify-backend-release-evidence.ps1 against the existing evidence directory. It reads TRX/source-state and publish files, verifies expected counts, identities and known secret slots. It cannot establish provenance, security of all content, or production readiness. If the run used a different Repeat setting, pass that actual value; never decrease counts merely to mask failures. Keep raw evidence outside the repo.
3. Review `git status --short`, `git diff --stat`, `git diff --cached --stat` and the actual tested changes locally. `git ls-files -- ':(glob)**/appsettings.Production.json' ':(glob)**/appsettings.Staging.json' ':(glob)**/appsettings.Development.json' ':(glob)**/secrets.json'` must not list private files. Review all reachable history and base config with a secret scanner or local manual process. If exposed, rotate/revoke the credentials and remediate history before pushing. Do not assume .gitignore cleans historical commits. Filename checks are not a complete secret scan.
4. Start API with its existing Development HTTPS launch profile and a dedicated development/test database, not production. Confirm /health/live and /health/ready return 200 Healthy, /openapi/v1.json and /odata/v1/$metadata return 200, /odata/v1/Products?$top=1 returns 200 and /api/cart without credentials returns 401. Use trusted TLS; do not bypass certificate checks. Confirm local login and correct role routes with disposable accounts if needed; existing HTTP tests cover broader behavior. Stop API afterward. For cross-origin FE dev, configure explicit origin via user secrets and verify browser preflight when FE is started; do not claim real FE integration has already run.
5. Commit the connectivity preflight fix and acceptance files after review. Suggested commit: [HHT-01/12/2026] Complete Backend MVP Acceptance And Frontend Handoff. An optional local annotated tag v1.0.0-backend-mvp can identify the approved commit; check it does not already exist. Push only after reviewing secrets and the release diff. Do not merge or tag a failed or unreviewed run. No automatic Git writes are part of this package.

## Production obligations and scope limits

The local MVP is not an actual production deployment. Host/provider, TLS and trusted proxy setup, isolated SQL database and migration identity, backup and tested restore, real Cloudinary smoke test, environment-specific secret store, monitoring/log retention, representative performance/load testing, edge/distributed rate limiting if applicable, and production operational sign-off remain open. Follow docs/backend-deployment-readiness.md. Do not use test credentials or the integration test suite in production. No refresh-token/password recovery flow, online payment gateway (VNPay/MoMo/etc.), multi-shop platform or real-time push notification transport is part of the accepted COD MVP. These are potential later enhancements, not silently completed features.

Owner sign-off: __________________ | Date: __________________
Decision: Local MVP accepted / blocked (select after all required local gates pass)
