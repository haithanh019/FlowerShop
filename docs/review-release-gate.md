# Review final release gate — 5.11.9

Baseline commit: 8aaca7880cdebaabf4d48304c0a13ff9e168d0cc.
Status: source audit and acceptance package prepared; runtime and database evidence pending.

## Source review

Existing migration `20261130052813_AddReviewModerationSupport` adds four columns, three constraints, two indexes, one optional NO ACTION moderator FK. Existing unconditional unique OrderItemId prevents reuse after soft delete. Customer and Admin mutations use the same transaction-owned OrderItem lock and reread tracked state after acquisition. Create/Update validate verified purchase; Restore also revalidates; Delete can withdraw despite payment anomaly. Public list and aggregate share the same visibility predicate. All nine REST actions exist. DTOs isolate public/internal information, but user-provided comments must be rendered as plain text by FE. No production C# changes in this package.

## Acceptance order

1. Confirm `FlowerShop_Test` is isolated, MARS disabled, no running API/tests writing to it. Check the existing migration has been applied to the test DB. Do not run scripts against production. Backup if needed; do not auto-repair data or roll back schema casually.
2. In SSMS run existing `scripts/review-moderation-schema-verify.sql`, then `scripts/review-integrity-audit.sql`. Require both PASS and zero violations. The audit covers all historical states, including withdrawn reviews; a historical payment anomaly is still an integrity exception, even when withdrawal is permitted. Moderator role drift is informational, not a proof of unauthorized historical moderation.
3. From repository root with dependencies restored, run `& .\scripts\test-review-release-gate.ps1`. Expected focused cases: 35,48,20,15,10,4,6 = 138. Default 5 repeated runs of 36 command/moderation/HTTP cases (includes concurrency); product HTTP regression; full solution. Require exact focused counts, all passed, no skipped or empty reports. Store TRX outside source control; the script checks actual report counters.
4. Repeat SQL schema and integrity audits after tests. Both must still pass.
5. Run `scripts/review-rating-reference.sql` with a selected active product ID. Compare all seven numeric fields with REST summary and count/average with OData detail and unfiltered public list total. Quiesce writes while comparing. Empty product -> null average and zero counts. A zero-row or zero-review dataset does not demonstrate lifecycle behavior; use existing fixture tests. Missing or inactive product -> REST 404 and OData detail 404. SQL reference is independent expected output, not automated API comparison.
6. Optional workload check in SSMS: use Actual Execution Plan and STATISTICS IO/TIME on representative data; measure OData rating filter/sort with realistic data. Do not claim latency or index effectiveness without measurements.
7. Confirm `git diff --cached --check`, review changes, record source SHA, TRX path, SQL outputs, date and tester. No production deployment is implied. Review APIs are already mapped; this gate is acceptance, not a rollout flag. Mark 5.11 complete only after runtime and SQL evidence passes.

## Sign-off

- [ ] Schema verification (pre/post)
- [ ] Integrity audit (pre/post)
- [ ] Build with warnings as errors
- [ ] Focused 138/138
- [ ] All repeated regression runs
- [ ] Product HTTP regression
- [ ] Full solution, no failures/skips
- [ ] Rating reference comparison
- [ ] API contract reviewed
- [ ] Commit and sign-off

No build/test execution, SQL audit or performance measurement was possible in the generation environment. Historical integrity audit scripts are deliberately read-only. No new migration or dependency changes required. Production hardening (including rate limits beyond auth, deployment and moderation policy) remains part of final backend acceptance.
