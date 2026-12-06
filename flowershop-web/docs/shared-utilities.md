# 6.2.7 — Shared constants, enums and utilities

Backend baseline: `e918748f66704772cc4dbf4e3cdde8353b29c2e8` (`develop-BE`).
Frontend baseline: `9ded7e30b41e84e27d059471893f4a84ad2d80f3` (`develop-FE`).

## Enums and presentation

- `src/constants/enums.js` mirrors all ten Domain enum files, including numeric `UserRole`.
- `JWT_ROLES` is deliberately a separate string map. UI role hints never replace authorization.
- Only `CHECKOUT_PAYMENT_METHODS` (COD) is supported by checkout. Other enum values are not available payment options.
- `getEnumLabel("OrderStatus", ORDER_STATUS.Shipping)` returns Vietnamese display text. Unknown values are not coerced or echoed.
- Keep existing API registry, OData limits and error codes in their respective modules.

## Currency and dates

- `formatCurrency(250000)` displays VND using `vi-VN`. Up to two decimals are preserved for values such as `"250000.25"`; decimal strings are formatted directly by modern Intl without conversion to Number. Numbers already rounded in JSON cannot be recovered; use server totals, not this display helper, for financial authority. The helper accepts canonical decimal strings with up to 16 integer digits and two fractional digits, and conservatively rejects numeric values at or above 2^46 or with more than two fractional digits. Missing values display an em dash. Invalid values throw.
- `parseApiDateTime` requires ISO date-time with explicit `Z` or `±HH:mm`. Accepts up to seven fractional digits from .NET, truncating to milliseconds for JS Date. `formatDateTime` displays in `Asia/Ho_Chi_Minh` with Vietnamese locale. Offset-less legacy timestamps must be resolved against actual API semantics before use; never append `Z` blindly. Missing dates display an em dash. Invalid dates throw.
- Display locale, currency and time zone are FE choices for this Vietnamese storefront. Do not use these utilities for financial arithmetic or voucher validity decisions.

## Pagination

`getPagination({ page: 2, pageSize: 12, totalCount: 25 })` returns immutable page metadata. `totalCount` is from REST `totalCount` or OData `@odata.count`. If not provided, use null; `totalPages` and `hasNext` remain null, not zero/false. Empty results with known count have zero pages. No automatic page clamping, no fabricated next link. Use actual server page metadata/continuation links where appropriate. Endpoint limits remain in the OData builder or feature contract.

## Verification

Run from `flowershop-web`:

```powershell
npm run format
npm run check
npm run test -- tests/unit/enums.test.js tests/unit/shared-utilities.test.js
npm run verify
```

Enum contract tests read sibling `FlowerShop.Domain/Enums/*.cs` in the monorepo. They deliberately fail if the source files are missing or use unsupported declaration syntax. No API server, database, new dependency or backend change is needed.
