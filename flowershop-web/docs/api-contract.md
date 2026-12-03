# Backend API contract mapping — 6.2.1

Baseline: `e918748f66704772cc4dbf4e3cdde8353b29c2e8`.

Authoritative source: `../../docs/backend-api-contract.json` (relative to this document),
`backend-api-inventory.md` and `frontend-integration-guide.md` in the same backend docs directory.
The registry mirrors the nine fields of each manifest action; object keys are frontend identifiers.
It is not a complete DTO schema or a security boundary. The backend remains the authority.

## Usage

```js
import { buildEndpointPath, getEndpoint } from "@/lib/api/endpoints";

const endpoint = getEndpoint("products.detail");
const path = buildEndpointPath("products.detail", {
  key: "8a4aa123-9912-4393-b07c-5fd7de454baa",
});
```

`endpoint.method` is `GET`; `path` is `/odata/v1/Products(8a4aa123-9912-4393-b07c-5fd7de454baa)`.
The helper only builds relative paths for known endpoint keys and canonical GUID parameters.
Query serialization, HTTP requests, authorization, errors and DTO validation are later steps.

## Integration rules

- 63 actions: 57 REST, 6 OData; 9 Public, 27 Customer, 27 Admin.
- REST uses camelCase and numeric enums; OData uses EDM property casing (PascalCase).
- OData lists use `value`, optional `@odata.count` and `@odata.nextLink`. No `$expand`.
- Public product list/detail use OData; images and reviews use separate REST routes.
- `204` has no body. Checkout accepts `200` (replay) and `201` (creation).
- Image upload uses multipart field `file`; do not set its boundary manually.
- Cart update/delete use `cartItemId`, not `productId`.
- Checkout accepts COD (`paymentMethod: 1`) only. Reuse the same checkout request ID and exact
  payload for ambiguous retries; new intent requires a new ID. Server totals are authoritative.
- Protected roles are metadata for client integration only; never treat them as authentication.
- No refresh-token, password-reset or server logout endpoint in this baseline.
- No universal response envelope. Handle ProblemDetails, validation errors, OData errors and empty
  responses separately.

## DTO scope

The registry records request and response DTO names and success status codes, not field validation
schemas. Use the backend integration guide and actual DTO definitions when implementing each feature.
For example, `LoginDto` uses `email`, `password`; `CheckoutRequestDto` uses `checkoutRequestId`,
`shippingAddressId`, `paymentMethod`, optional `note`, optional `voucherCode`.

## Verification

From `flowershop-web`, run `npm run format`, `npm run check`, `npm run test`, `npm run verify`.
The contract test reads the backend manifest from the repository root. Keep that file available;
if missing, restore it from the approved baseline rather than skipping the test. No network or
running backend is required. If the manifest changes deliberately, review and update the registry
and tests together. Never change the backend manifest just to make a frontend test pass.
