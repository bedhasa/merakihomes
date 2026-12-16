# Notifications

Meraki Services has one notification service, in `backend/notifications/`. Modules never send email or push themselves. They call `notifications.enqueue(...)` and the service does the rest.

| Channel | How it is delivered | Cost |
|---|---|---|
| In-app | A row in `notifications`, shown in the web header bell, the management header bell and the mobile app | Free |
| Email | Brevo's HTTPS API in production (`BREVO_API_KEY`), or SMTP through `nodemailer` (Mailpit locally) | Free tiers available |
| Push | Firebase Cloud Messaging HTTP v1 (Android) | Free |

## How it works

```
handler (BEGIN … COMMIT)
  └─ notify.enqueue(client, 'booking.confirmed', { to, data, entity })
        ├─ resolves recipients → address, language, preferences, push devices
        ├─ INSERT notifications             one feed row per recipient
        └─ INSERT notification_deliveries   one outbox row per email/push channel
worker (in the API process, or npm run worker:notifications)
  └─ claims due rows (FOR UPDATE SKIP LOCKED) → SMTP / FCM → sent | skipped | retry | failed
```

- **Transactional outbox.** Pass the transaction's `client`. The feed and outbox rows then commit or roll back with the business change. `enqueue` uses a savepoint, so a notification failure never breaks the booking or payment it describes. Failures are logged.
- **Retries.** A failed send is retried after 1m, 5m, 30m and 2h, up to `NOTIFICATIONS_MAX_ATTEMPTS` (default 5), and then marked `failed`. Each attempt's error is stored in `notification_deliveries.error_message`, with email addresses masked.
- **Skipped, not faked.** With no email transport configured, a device with no push token, or a token FCM rejects, the delivery is marked `skipped` with a reason. Tokens that FCM reports as unregistered are disabled in `push_devices`.
- **Language.** Text is rendered from `notifications.*` in `shared/locales/{en,am}.json` in the recipient's language:
  - Customers: `customers.preferred_locale`, stored when the web app sends `X-Locale`.
  - Guests: the language of the request that created the booking.
  - Staff: English.
- **Preferences.** People can turn email or push off per category in `notification_preferences`. In-app is always on. The `proposal` and `account` categories cannot be turned off.

## Code map

| File | Purpose |
|---|---|
| `events.mjs` | **Event catalog.** Lists who gets what, on which channels, and where it links. |
| `index.mjs` | `createNotificationService`: `enqueue`, `rememberLocale`, `dispatchOnce`, `startWorker`/`stopWorker`, `registerRoutes`. |
| `recipients.mjs` | Recipient specs → contact details (`customer`, `worker`, `staff` by id or permission, `guest`, `booking`). |
| `templates.mjs` | `{param}` interpolation, date and money formatting, branded email HTML. |
| `worker.mjs` | Outbox claim, send and settle loop. |
| `routes.mjs` | Feed, read, preferences and push-device routes, mounted for customers, professionals and staff. |
| `channels/email.mjs`, `channels/push.mjs`, `channels/memory.mjs` | Email (Brevo HTTPS API or SMTP), FCM (no Firebase SDK, just `node:crypto` and `fetch`), and test transports. |

### Events wired today

| Event | Recipients | Triggered in `backend/index.mjs` |
|---|---|---|
| `account.welcome` | customer | web and mobile registration |
| `booking.received`, `ops.booking_received` | customer or guest; staff with `bookings.manage` | both `POST /api/bookings` handlers |
| `booking.confirmed` / `in_progress` / `completed` / `cancelled` | customer or guest | booking status PATCH; item status PATCH (when the parent status changes) |
| `booking.worker_assigned`, `job.assigned` | customer or guest; the professional | `POST …/assignments` |
| `proposal.reschedule` / `price` / `worker` | customer or guest | the three proposal endpoints |
| `ops.proposal_decided` | staff with `bookings.manage` | customer approval endpoints |
| `payment.received`, `ops.payment_received` | customer or guest; staff with `payments.read` | demo payment (verified only) |
| `ops.contact_received` | staff with `contacts.read` | `POST /api/contact` |
| `professional.account_created` | the professional | professional credentials endpoint |

## Adding a notification

1. Add the event to `backend/notifications/events.mjs`: text `key`, `category`, `channels` per recipient type, and `action` paths.
2. Add `notifications.events.<key>.title` and `.body` to **both** `shared/locales/en.json` and `am.json`. Use only plain `{param}` placeholders, with the same set in both languages. `npm run i18n:check` enforces this.
3. Call it inside the handler's transaction:
   ```js
   await notify.enqueue(client, 'booking.rescheduled', {
     to: [{ type: 'booking', bookingId }],            // or { type: 'staff', permission: 'bookings.manage' }
     data: { reference, service, date: newStart },     // `date` and `amount` (+ `currency`) are formatted per language
     entity: { type: 'booking', id: bookingId },
   });
   ```
4. Add a case to `backend/notifications.test.mjs`. It uses `createMemoryTransports()`, so nothing is really sent.

## API

The same routes are mounted under `/api/customers/me`, `/api/professionals/me` and `/api/management/me`:

| Method and path | Purpose |
|---|---|
| `GET …/notifications?limit=&before=` | Feed page, plus `unreadCount` and `nextCursor` |
| `GET …/notifications/unread-count` | Count for the bell badge (web polls every 60s and on focus) |
| `POST …/notifications/:id/read`, `POST …/notifications/read-all` | Mark one or all as read |
| `GET`/`PUT …/notification-preferences` | Email and push toggles per category |
| `POST …/push-devices` `{token, platform}` | Register an FCM token (the token moves to the account that signed in last) |
| `DELETE …/push-devices` `{token}` | Unregister a token (sign-out) |

## Setup

### Local email (Mailpit)

```bash
npm run mail:dev        # starts mailpit-dev from docker-compose.dev.yml
```

Then set the following in `.env` and restart the API. Every email appears at http://localhost:8025 and nothing leaves your machine.

```
SMTP_HOST=127.0.0.1
SMTP_PORT=1025
SMTP_SECURE=false
EMAIL_FROM="Meraki Services <no-reply@meraki.local>"
```

### Production email (free options)

**On Railway, use the Brevo API.** Railway's Trial and Hobby plans block outbound SMTP ports (25, 465, 587 and 2525), so any SMTP option times out there. The Brevo API uses HTTPS on port 443 instead:

```
BREVO_API_KEY=<Brevo → SMTP & API → API keys; Restricted → Transactional email; starts with xkeysib->
EMAIL_FROM=Meraki Services <sender-verified-in-brevo@example.com>
APP_URL=https://<web app URL>        # makes "View details" links absolute
```

`BREVO_API_KEY` takes precedence over `SMTP_HOST`. Don't enable Brevo's IP allow-listing, because Railway has no fixed outbound IP. The SMTP options below suit hosts that allow outbound SMTP:

| Option | Settings | Limit |
|---|---|---|
| Brevo | `SMTP_HOST=smtp-relay.brevo.com`, `SMTP_PORT=587`, `SMTP_SECURE=false`, plus SMTP login and key from the Brevo dashboard | About 300 emails a day on the free tier |
| Gmail | `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, `SMTP_SECURE=true`, `SMTP_USER=<address>`, `SMTP_PASS=<app password>` | Fine for low volume; needs 2-step verification |
| Your own server | Postfix or similar | Only environment variables change |

Before sending to customers, add **SPF** and **DKIM** records for the `EMAIL_FROM` domain (the provider shows the values). Without them, mail lands in spam.

### Push (Firebase Cloud Messaging)

1. Create a Firebase project and add an **Android app** with package `com.merakihomes.mobile`. Download `google-services.json`.
2. Mobile builds: upload `google-services.json` as an EAS **file** environment variable named `GOOGLE_SERVICES_JSON`. `app.config.js` adds it only when it is present. Push needs an EAS development or production build; **Expo Go cannot receive remote push**.
3. API: in Firebase, go to **Project settings → Service accounts → Generate new private key**. Put the JSON (raw or base64) in `FCM_SERVICE_ACCOUNT_JSON` on the API service only.
4. Sign in on the Android build and allow notifications. A row appears in `push_devices`, and booking status changes now arrive as pushes.

**iOS:** `getDevicePushTokenAsync` returns an APNs token on iOS, and FCM cannot use it, so the app skips push registration on iOS. iOS users still get in-app and email. Enabling iOS push later needs an Apple Developer APNs key uploaded to Firebase and `@react-native-firebase/messaging` to obtain FCM tokens. No backend change is needed.

### Running the worker separately

By default the worker runs inside the API (`NOTIFICATIONS_WORKER_ENABLED=true`). To move it out:
1. Deploy a second service with `npm run worker:notifications`.
2. Set `NOTIFICATIONS_WORKER_ENABLED=false` on the API.

Several workers are safe to run together because rows are claimed with `FOR UPDATE SKIP LOCKED`.

## Not yet built

- Password reset and email verification. Each is a token table plus one `enqueue('account.…')` call.
- SMS for phone-only recipients (professionals, guests without email). Add a `channels/sms.mjs` transport and an `sms` channel in the catalog.
- iOS push (see above).
- Real-time delivery to open browsers. The web app polls today; Server-Sent Events could replace polling later.
