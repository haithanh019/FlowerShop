# Forgotten password and email verification

| Page               | BFF route                        | Backend                                       |
| ------------------ | -------------------------------- | --------------------------------------------- |
| `/forgot-password` | `POST /api/auth/forgot-password` | `POST /api/auth/forgot-password`              |
| `/reset-password`  | `POST /api/auth/reset-password`  | `POST /api/auth/reset-password`               |
| `/verify-email`    | `POST /api/auth/verify-email`    | `POST /api/auth/verify-email`                 |
| `/account`         | `profile.resendVerification`     | `POST /api/me/profile/email-verification` 204 |

- The mailed link holds its code after `#`. Browsers never send that part to a server, so it stays out of access logs.
- A reset code works once within 30 minutes, a verification code once within 24 hours. A new mail replaces the old code. The database keeps only a SHA-256 hash; the code itself is made while the mail is sent.
- The answer of `/forgot-password` is the same for every email. Each account gets at most one mail of a kind a minute and five an hour.
- A new password ends all sessions of the account: access tokens carry a version (`sv`) that grows with every reset.
- `/verify-email` waits for a press of the button, because mail programs open links to scan them.
- Unverified customers can still buy.
- All three public routes share `handleAccountAction` with registration: same origin check, strict body, only `{ "done": true }` or a safe code as the answer.
