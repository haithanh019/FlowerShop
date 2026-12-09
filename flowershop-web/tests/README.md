# Frontend Testing

Phase 6.1.4 provides two unit tests, two component tests and two Chromium end-to-end tests for the existing foundation pages. Integration tests will be added alongside the API client in Phase 6.2.

## Setup

From `flowershop-web` on Node.js 24 LTS:

```powershell
npm install -D -E vitest@4 vite@7 @vitejs/plugin-react@5 jsdom@27 @testing-library/react@16 @testing-library/dom@10 @testing-library/jest-dom@6 @vitest/coverage-v8@4 @playwright/test@1
npx playwright install chromium
```

Vitest and @vitest/coverage-v8 must resolve to the same version. Do not use --force or --legacy-peer-deps to bypass incompatible dependencies.

```powershell
npm pkg set "scripts.test=vitest run"
npm pkg set "scripts.test:watch=vitest"
npm pkg set "scripts.test:coverage=vitest run --coverage"
npm pkg set "scripts.test:e2e=playwright test"
npm pkg set "scripts.test:e2e:report=playwright show-report"
npm pkg set "scripts.verify=npm run check && npm run test:coverage && npm run build && npm run test:e2e"
npm run format
npm run verify
```

`verify` stops on the first failing command. Playwright starts the production build on loopback port 3100 and stops it when the test run finishes. Keep that port free and do not run a Next.js development build in the same folder at the same time. Run `npm run build` before running `npm run test:e2e` separately.

Coverage includes source modules, but no percentage threshold is set until substantive application logic exists. Reports are generated in `coverage/`, `playwright-report/` and `test-results/`; do not commit these directories.

No API requests or database changes are required by these six tests. Future backend integration tests must use isolated test data and the backend test environment, not production data.

The homepage is still a placeholder. Update tests alongside legitimate feature changes rather than preserving placeholder copy forever.
