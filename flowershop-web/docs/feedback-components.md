# 6.3.3 — Dialog, Modal, Toast & Badge

Install the single runtime dependency with `npm install -E sonner@2` and commit package.json and package-lock.json together. Do not alter the Tailwind Turbopack loader.

## Native dialogs

`Dialog` is a controlled, native HTML dialog using `showModal()` and `close()`. The caller owns `open` and `onOpenChange`. It stays mounted; use the native top layer, background inertness and focus behavior. Escape requests close unless `dismissible` is false. There is no backdrop-click dismissal. Avoid nested dialogs and `method="dialog"` forms in this foundation. Do not manipulate the native open attribute directly. Browser focus behavior is covered by E2E tests, not the jsdom stub. Background page scroll locking is not implemented here.

`Modal` is an informational wrapper with a close action. `ConfirmDialog` uses `alertdialog` and orders the safe cancel action first. `onConfirm` does not close automatically. The feature owns pending/success/failure state, duplicate-submit protection, and any asynchronous error handling. `busy` disables both actions and prevents Escape. Keep a useful error message in the dialog when a request fails; do not rely on an external toast while the native top layer is open. No backend action is wired in this step.

## Toast and badges

`ToastProvider` mounts one Sonner toaster within the root query provider. `notify(type, message, { description })` accepts success, warning, error and info; use safe localized strings, never raw exceptions or secrets. They open in the top right corner, `--notice-top` in `globals.css` keeps them below a header that stays on screen, and the same file gives each type its colors. Toasts default to 6 seconds with a close control; persistent or field-level errors must also be shown inline. Do not emit toasts during render. Close a dialog before notifying if the message must be visible outside it.

`Badge` renders text with neutral, primary, success, warning, danger or info variants. Feature code maps domain statuses and labels to visual variants; a badge does not imply permissions or enforce transitions. Meaning is communicated by text, not color alone.

`FeedbackPreview` is a temporary local-only fixture on the homepage. Keep the previous form preview and heading. It will be removed with the official homepage in 6.5.1.

## Verification

Run `npm run format`, `npm run check`, `npm run test -- tests/components/feedback-components.test.jsx` and `npm run verify`. The component tests stub native dialog methods and Sonner dispatch. Playwright verifies native focus, Escape, confirmation, toast dismissal and mobile sizing. No backend, database or live connectivity tests are required for this UI step.
