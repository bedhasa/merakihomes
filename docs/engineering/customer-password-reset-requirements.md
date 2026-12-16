# Customer password reset requirements

The current customer sign-in flow has no password reset route or token store. The API has no email delivery provider or sender configuration; its contact form saves customer submissions for staff review and does not send a reset link. The sign-in page therefore keeps its existing Contact fallback and clearly says that an online reset is not available. It does not claim that an email was sent.

A secure reset feature will need all of the following before it can be implemented:

- A verified email delivery provider and sender domain, with server-only credentials stored in the deployment environment.
- Backend request and completion endpoints that return generic responses to avoid revealing whether an account exists.
- Cryptographically random, single-use, short-lived reset tokens. Store only a hash of each token, enforce expiration and one-time use, and invalidate existing sessions or reset tokens after a password change.
- Rate limits, audit events, and tests for invalid, expired, reused, and valid tokens.
- A customer-facing reset form that never asks for an existing password or sends credentials in a URL except for the one-time token.

Until this infrastructure exists, customers can use the Contact page for account help; staff must verify the request through the normal support process.

## Implementation status

The password-reset flow is now implemented in the customer API and web app. This file's opening paragraphs record the state before implementation; online reset is available only after the deployment environment has the settings below and the database migration has been applied.

### Email setup

Meraki Services had no email provider configured. The implementation uses the Resend HTTP API. Create a Resend account, verify the sender domain, then configure these server-only settings in the API deployment:

- `RESEND_API_KEY`: the Resend API key. Never put it in a browser-visible `NEXT_PUBLIC_` variable.
- `PASSWORD_RESET_FROM_EMAIL`: a sender address on the verified domain, such as `Meraki Services <accounts@example.com>`.
- `APP_URL`: the public website origin, using HTTPS in production.

The `.env.example` file contains safe placeholders. Delivery has not been configured or verified as part of this implementation.

### Database and security

Run the normal reviewed production migration process to apply migration `024_customer_password_reset.sql`. It adds a per-customer session version and a reset-token table. Only a SHA-256 hash of the 256-bit random token is stored; the link expires after 30 minutes, a new request replaces the previous token, and successful use consumes it and increments the session version. Requests receive a generic response for known and unknown email addresses. Reset requests and completions have separate IP-based rate limits.

Password-reset requests work for active email/password accounts. Google-only accounts do not have a password to reset; Google sign-in is unchanged.
