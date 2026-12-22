# 6.3.4 — Loading, Skeleton & Empty State

## Opening a page

`PageLoader` in the root layout covers a new or reloaded page until the session is known, no first read is running, and the pictures on the screen and the fonts are there; at most 2.5 seconds. Its bar and percentage are the share of these tasks that are finished, counting the page itself; a task that joins later never moves that bar back, and its last task is the look for pictures and fonts, so it is full only when the page is. The thin line shows the share of finished first reads of each later batch; reads that start when others answer can lower it. Then the parts keep their own loading states. Moving inside the website shows only a thin line at the top.

This step adds reusable presentation primitives, not data fetching or business actions.
The existing Tailwind semantic tokens, Button, ApiError, cn and providers remain unchanged.

| Component           | Contract                                                          |
| ------------------- | ----------------------------------------------------------------- |
| Spinner             | Decorative indicator, size sm/md/lg, optional className           |
| Skeleton            | Decorative placeholder; caller provides dimensions with className |
| LoadingState        | Visible status announcement, optional label and className         |
| ProductCardSkeleton | Decorative fixed card structure; no fake product data or controls |
| EmptyState          | Optional title, description, action React node and className      |
| ErrorState          | error, optional onRetry, retrying and className                   |

Use a single accessible loading announcement for a skeleton group; do not expose each
placeholder as a separate status. `motion-safe` disables decorative animation under
prefers-reduced-motion. Empty states have no default action. ErrorState only resolves
known normalized messages for ApiError; arbitrary exceptions receive a generic message.
No stack, raw error message or response body is rendered. The caller must supply an
appropriate retry callback only for retryable reads; do not pass a mutation callback.
Respect Retry-After, authentication/authorization errors and cancellation in the feature.
The retry button is disabled when `retrying` is true. No automatic retry is introduced.

For TanStack Query integrations, distinguish initial pending/fetching from background
refetching. Keep previously loaded data visible during background fetch/error as appropriate.
Handle paused/disabled queries separately; do not show an infinite spinner or interpret
undefined data as an empty successful response. Show EmptyState only after successful
retrieval of an empty collection. Actual feature-specific skeleton geometry and route-level
loading/error boundaries are deferred until their routes exist.

The homepage DataStatePreview is temporary, with four local state selectors and a simulated
retry. It calls no API and stores no data. Preserve previous previews and the original
foundation section for regression tests. Remove temporary previews when replacing the
homepage in 6.5.1; migrate their browser checks to the relevant real components or fixtures.

## Verification

- `npm run test -- tests/components/data-states.test.jsx` (13 tests)
- `npm run verify` (266 Vitest tests, 21 Playwright tests expected)
- The 8 opt-in live tests remain separate and unchanged.
- No dependency changes or backend required for this step.
