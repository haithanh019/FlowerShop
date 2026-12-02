# Backend final audit — 5.13.1 Clean Architecture & Source Code Audit

Status: source review and executable acceptance tests prepared. Build and runtime evidence pending. Branch reviewed: develop, 2026-11-30. This is not a production release approval.

## Reviewed dependency graph

Direct ProjectReference edges (not transitive runtime dependencies):

| Project | Direct references |
| --- | --- |
| Domain | None |
| Infrastructure | Domain |
| Application | Domain |
| Utility | None |
| API | Application, Infrastructure, Utility |
| IntegrationTests | Application, Infrastructure, API |

All six projects declare net10.0, Nullable=enable, ImplicitUsings=enable. Domain and Utility have no direct package references. No circular direct project dependency in the inspected project files. Application uses repository contracts, not concrete EF repositories; Application has explicit Microsoft.Extensions.Identity.Core and Microsoft.Extensions.DependencyInjection.Abstractions dependencies. API is the composition root; its exception handler uses provider-specific exceptions. Do not move provider-specific code into Application or Domain. The source uses manual mapping and expression projections rather than an AutoMapper package. Category/Product IQueryable contracts are intentional OData boundaries, not a recommendation to expose every entity via IQueryable.

Declared package versions: EF Core SQL Server/Design/Tools 10.0.14, JWT Bearer 10.0.15, ASP.NET Core OpenAPI 10.0.14, ASP.NET Core OData 9.5.0, CloudinaryDotNet 1.29.3, xUnit 2.9.3. These are observed project declarations, not a resolved dependency inventory or vulnerability verdict. No explicit LangVersion in inspected project files; inspect evaluated settings if C# 13 is a hard requirement. Do not change SDK, language version or package versions without a compatibility test.

## Executable guardrails

BackendArchitectureTests contains six Fact tests:
1. Solution membership.
2. Exact direct project reference graph.
3. Framework, nullable and implicit using settings; no direct Domain/Utility package/framework/assembly references.
4. Compiled assembly references: selected project and provider boundaries.
5. Concrete API ControllerBase constructor dependencies do not directly inject Domain repository interfaces or Infrastructure/EF types.
6. Scoped registration of Domain repository/UoW and Application query/service interfaces; implementation assembly; structural DI validation; resolution of notification services and scoped UoW identity.

Tests 1–3 require the source tree (find FlowerShop.slnx above test output). They check project XML, not all evaluated conditional MSBuild imports. Test 4 is a direct assembly-reference check, not a complete static analyzer of reflective calls or transitive packages. Test 5 checks constructor parameter namespaces, not every possible method or service locator. Test 6 builds a local service collection with actual AddApplication/AddInfrastructure and mirrors the API's IJwtTokenService registration; it does not boot the real HTTP host or open a database connection. Open generic registrations are checked as descriptors, not all possible closed constructions. Real JWT, Cloudinary, SQL and API behavior remain covered by dedicated tests/acceptance. Changes to the intentional architecture require reviewing and updating the baseline rather than disabling tests.

## Findings and follow-up

| Finding | Priority | Action |
| --- | --- | --- |
| No explicit LangVersion in reviewed csproj files despite earlier C# 13 convention | Review | Check evaluated language version; decide whether to pin in production readiness |
| Patch versions differ across Microsoft packages | Review | Inspect resolved transitive graph and vulnerabilities, align only with regression evidence in 5.13.6 |
| Application has Identity and DI abstractions | Accepted tradeoff | Keep Domain independent; avoid broad refactor solely for purity |
| Domain query interfaces return IQueryable for OData use | Accepted tradeoff | Restrict to intended query flows; inspect exposure/performance in 5.13.3–4 |
| API ExceptionHandler knows EF/SqlClient exception types | Accepted boundary tradeoff | Keep transport/provider error mapping out of Domain; review disclosure in 5.13.3 |
| CheckoutVoucherRollout(true) currently hardcoded in Application DI | Follow-up | Make deployment-controlled configuration decision in 5.13.6; preserve replay/cancellation semantics |
| Cloudinary credentials checked at repository construction; production config not verified | Follow-up | Validate configuration, secret handling and external dependency behavior in 5.13.6 |
| No evidence of complete deployment/load/security acceptance | Pending | Complete subsequent 5.13 gates |

No full-tree exhaustive review was performed. GitHub search is limited to indexed/default-branch files; explicit csproj, DI, query and composition-root files were fetched on develop. Source review does not establish absence of defects.

## Acceptance (fill locally)

- [ ] Review current branch and source diff; record `git rev-parse HEAD`.
- [ ] `dotnet build FlowerShop.slnx -warnaserror` succeeds.
- [ ] BackendArchitectureTests 6/6 pass.
- [ ] Full `dotnet test FlowerShop.slnx` succeeds; no failed or skipped cases.
- [ ] Findings carried to relevant subsequent gates.
- [ ] Record test date, actual counts and commit; no production deployment implied.

Next: 5.13.2 Database Schema & Data Integrity Audit. No migration, dependency or production C# change is introduced here.
