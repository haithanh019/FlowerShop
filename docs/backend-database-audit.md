# Backend schema and data integrity audit — 5.13.2

Source basis: develop, reviewed 2026-12-01: FlowerShopDbContext, ModelSnapshot, migration history and earlier module audit contracts. Runtime evidence pending. Preserve current architecture and database. No migration, DDL, data repair or production deployment is included.

## Reviewed baseline

13 business tables plus dbo.__EFMigrationsHistory; 13 single-Id primary keys, 30 named nonclustered indexes, 17 foreign keys (CartItems -> Carts cascade only; other reviewed relationships NO ACTION), 29 named CHECK constraints. Five migration IDs in BackendDatabaseSchemaTests. SQL script checks expected names, key order, uniqueness, simple filter predicates, FK mapping/action, enabled/trusted CHECK/FK metadata, and migration history. It prints raw CHECK/default definitions for manual comparison against the migration/model; semantic equivalence of arbitrary SQL expressions, default definitions, column collations, included columns and extra indexes are not fully automated. Extra tables/indexes are informational and must be reviewed. The C# tests compare column names, SQL types (length/precision/scale) and nullability for all 13 mapped tables, exact migration history and current model/snapshot; they do not compare all schema semantics. Metadata permissions required; do not grant production permissions to test tooling.

## Acceptance procedure (Windows, repository root)

1. Stop API and other test processes. Confirm isolated FlowerShop_Test, MARS disabled, current source/migrations applied. Back up test data if needed. Never point integration tests to live FlowerShop/production.
2. `dotnet build FlowerShop.slnx -warnaserror` then `dotnet test --filter "FullyQualifiedName~BackendDatabaseSchemaTests"` (3 cases). First test is offline; other two require real SQL Server. If model is out of sync, inspect git diff and migration history; do not blindly add a migration or delete history.
3. In SSMS select FlowerShop_Test. Execute `scripts/backend-schema-verify.sql` (expect BackendSchemaResult PASS, zero violations). Review CHECK/default/filter definitions against ModelSnapshot and migration. Extra objects must be explained.
4. Execute `scripts/backend-data-integrity-audit.sql` (expect BackendDataIntegrityResult PASS, zero violations). Review separate observations: legacy/default-address anomalies require assessment; low stock or inactive cart products are allowed and revalidated by checkout. Missing historical notifications are not a failure without verified rollout coverage. Empty tables are inconclusive for real data coverage.
5. Reuse prior module SQL audits, without changing their scope: authentication-integrity-audit.sql; customer-profile-integrity-audit.sql; customer-address-integrity-audit.sql; order-management-integrity-audit.sql; voucher-usage-index-verify.sql; voucher-lifecycle-acceptance.sql; review-moderation-schema-verify.sql; review-integrity-audit.sql; notification-schema-verify.sql; notification-integrity-audit.sql. Some print anomalies without throwing; manually inspect every result set. Notification SQL files were not found on develop at review time; use the files already passed locally from 5.12.8 (do not skip or replace with a guessed version). Commit missing reviewed files if intended to be tracked. These prior audits complement the cross-module script (e.g., review purchase proof, notification event/status compatibility, authentication/legacy review).
6. Run `dotnet test` (real SQL Server). Rerun both new SQL scripts after all fixture cleanup. Require all tests passed and no skips; archive output outside repository. Avoid auto-repair, dropping constraints, resetting counters, deleting orders or fabricating historic notifications.

## Limitations

The database audit cannot reconstruct actual historical cart/stock movements without a stock ledger, prove application authorization, prove absence of deadlocks, measure performance, or establish that every historical business event has a notification. The new scripts are read-only in persistent database; table variables only. Existing order audit includes USE FlowerShop_Test and GO; execute in SSMS, not by pasting into a single SqlCommand. Full solution tests write isolated fixtures and clean up. Never run against production. Production audit/backup/migration deployment needs its own reviewed process.

## Sign-off (fill locally)

- Source commit SHA / date / tester: pending
- Strict build / 3 schema tests / full regression: pending
- SQL schema pre/post, zero violations / raw metadata reviewed: pending
- SQL data pre/post, zero violations / observations reviewed: pending
- Existing module audit output reviewed: pending
- Final result: pending (PASS only after all required evidence; BLOCKED for unresolved violations)
