# Private BFF, Profile And Addresses — 6.6

Signed-in pages call the Backend through `/api/private/{endpointKey}/{routeParams}`. The public BFF stays GET-only and never sends a token.

## Adding a private endpoint

1. Add the registry key to `PRIVATE_KEYS` in `src/lib/api/request-path.js`. Only enabled keys are reachable; method, role, body and path come from `api-contract.json`.
2. Call it from a feature service with `requestPrivateApi(key, { accountId, params, body, signal })`.
3. Use `privateQueryKey(accountId, ...)` for every query and mutation key, and `useSessionRecovery(error)` for their errors. `usePrivateMutation` does both for writes and reads the affected query again.

`accountId` comes from `requireRouteRole()` on protected pages and from `useAuth().session.accountId` on public pages. It is an identifier, not a credential.

## Checks before the Backend is called

| Check                                                         | Failure                    |
| ------------------------------------------------------------- | -------------------------- |
| Key is enabled, route and query parameters match the contract | 404 / 400                  |
| HTTP method matches the contract                              | 405                        |
| Same origin; writes must send an allowed `Origin`             | 403 `AUTH_ORIGIN_REJECTED` |
| Session cookie is present, well formed and not expired        | 401 `SESSION_REQUIRED`     |
| `X-FlowerShop-Account` equals the account in the cookie       | 409 `ACCOUNT_CHANGED`      |
| Role matches the contract                                     | 403 `ACCESS_DENIED`        |
| Body is a JSON object of at most 8 KiB                        | 400 / 413                  |

The Backend remains the authority: it validates the JWT, the role, the DTO and the ownership of each record. The account header is a consistency check, not a credential. It stops a page opened by one account from saving data after another tab signed in as someone else.

Responses are `no-store`. A 401 refreshes the session, so the route boundary sends the customer to login. `ACCOUNT_CHANGED` reloads the page for the new account.

## Profile

`/account` reads `profile.get` and saves `profile.update`. Only full name and phone can change; a blank phone is sent as `null`. A new password goes through the mail of `forgot-password`, sent to the address of the account. The form follows the Backend limits (name 2–150 characters, phone up to 20 characters with at least 7 digits). A save that finishes after logout does not restore the cleared cache.

## Addresses

`/account` lists, adds, edits and removes addresses and sets the default one. The Backend decides the default: the first address becomes the default, and removing the default promotes the oldest remaining address. The list is therefore read again after every change, and after a failure, because a request that timed out may still have been saved. Writes are never retried automatically.

The form follows `UserAddressUpsertDto`. Province, district and ward are chosen from lists. `GET /api/provinces` on the web server reads them from `provinces.open-api.vn` (version 1, with districts, as in the Backend settings) and keeps them for a day; `?province=` and `?district=` give the next level. The names are saved as text. When the service does not answer, or a saved name is not in its lists, the fields become text fields, so an address can always be saved. The province list holds only `DELIVERY_PROVINCE`, and another province is refused by the form. The country is `VN` and is asked, like the postal code, only for an older address that has another value. The name and phone of the profile fill a new address.
