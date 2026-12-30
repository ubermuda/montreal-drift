# Public player feedback

Players can submit a bug or request a model without a GitHub account. GitHub issues and their images are **public**. Anyone can copy them. Removing a queue record does not remove an issue or its image from Git history. Never include personal information, credentials or private screenshots.

## Submission

1. Show exactly what will be published. Use [the shared formatter](../src/feedback/issue.js) to render the reviewed title, sections, driving link, screenshot and expandable trace. Show the player the actual image. A retake or edit needs a fresh preview. Never automatically send a draft.
2. Only on explicit **Publish to GitHub**, POST same-origin JSON to `/api/feedback` with `publish: true`, `consentVersion: 1`, the lowercase UUID v4 `id`, `preview` from `issuePreview(report)` and the reviewed report fields. The [handler](../functions/api/feedback.js) regenerates the issue and checks title and Markdown byte for byte. The receipt marker protects retries. This check prevents mismatches between the form and API. It cannot authenticate anonymous callers.
3. HTTP 202 with `{ "ok": true, "id": "…" }` confirms **queued** only. Retain the draft on errors. Check fields and consent (400), origin (403), method (405), 256 KiB body limit (413), JSON format (415), duplicates or quotas (429), and storage (503). Static hosting and standalone Vite cannot deliver reports.

All reports require `type` (`bug` or `model`), `title` (1–120 JS string units) and `details` (1–2400). Optional fields are `location` (200), `siteId` (180) and an empty `website` honeypot. A modelling request needs a location, site ID or game position. Never attach logs or screenshots to a modelling request.

- Driving bugs use `page: "city"` and require game `position` (map x, z and heading in radians), the game canvas JPEG (96 KiB maximum, up to 960 × 540 or portrait) and a 16 KiB structured trace. Capture only game content. Never capture the desktop, typed keys, console text, URLs or device location.
- The [evidence validator](../src/feedback/evidence.js) accepts up to 150 samples from the preceding 15 seconds at 10 Hz. Each row contains age in milliseconds, x, z, heading, speed, elevation, steering, throttle, brake and flags. Up to 32 events contain only age and a known code. Short sessions can have fewer samples.
- Gallery and Compendium bugs use `page: "gallery"` or `page: "compendium"` with `basic: true` and no position, screenshot or trace.

## Publishing

The [private outbox](../functions/api/feedback/outbox.js) accepts authenticated JSON POSTs only. Use a dedicated server-side `FEEDBACK_OUTBOX_SECRET` as a bearer token. Never include that token in the game, repository, diagnostics, query string or screenshots.

- `{"action":"claim"}` returns 204 when empty, or one reviewed report with a 15-minute lease. Only rows from the public outbox with the current consent version qualify. Never copy older private reports into this table.
- The publisher must check the consent flag, receipt marker and image digest, decode and re-encode the JPEG without metadata, and store the result on the dedicated `feedback-images` branch at the reviewed digest path. Never commit uploaded bytes verbatim. Check existing bot issues for the marker before creating an issue. Use the exact title and body returned by the claim.
- Acknowledge with `{"action":"ack","id":"…","lease":"…","issue":123}` or permanently reject invalid evidence with `{"action":"reject","id":"…","lease":"…"}`. Both clear the original JPEG. A stale lease returns 409. Leave transient failures for retry after lease expiry.

## Operations

Apply migrations in order through [0003_feedback_health.sql](../migrations/0003_feedback_health.sql) before releasing the health check. The authenticated publisher sends `{"action":"heartbeat"}` after processing both queues. The anonymous HTTP 202 receipt and public GET `/api/feedback/status` include a `delayed` boolean when the last success is missing or at least 45 minutes old, or an eligible anonymous report has waited that long. No report data is available from this status endpoint. See [monitoring and recovery](../tools/feedback/README.md#monitoring-and-recovery).

Apply [the migration](../migrations/0001_feedback.sql) to the dedicated production database before enabling submissions. [Wrangler configuration](../wrangler.toml) binds `FEEDBACK_DB` exclusively to production. Configure the same high-entropy secret separately in production Pages and the trusted GitHub Actions publisher. Never grant preview builds access to production bindings. Rotate both secret copies together.

The queue has shared limits of 30 submissions per minute, 240 per rolling day and 1,800 retained rows. Matching text, page and coordinates are suppressed for 60 seconds even after a retake. These controls limit accepted storage, not request volume. One sender can exhaust capacity. The handler records no IP, cookies or user agent. Infrastructure logs are separate. Treat all submissions as untrusted.

Claims exclude rows older than 30 days. Valid submission batches purge older rows and remove completed or rejected reports without a pending screenshot after five days. At 240 completed reports per day, five days use 1,200 of the 1,800 slots. The hard cap leaves space for unresolved reports, but a sustained outage can fill it. During idle periods they remain until the next cleanup. Authorized operators can run `DELETE FROM feedback_outbox WHERE created_at <= unixepoch()-2592000` privately in the verified database. This policy only covers the queue. Public issues, images and provider backups are independent.

## Local checks

Run `node --test test/feedback-api.test.js` on Node 24. The tests use in-memory SQLite, the real migration, and synthetic evidence. To test routes, build with `npm run build`, then use `wrangler pages dev dist --local --ip 127.0.0.1 --port 23913 --d1 FEEDBACK_DB --persist-to node_modules/feedback-local` with a disposable local secret. Apply the migration to the fresh local D1 SQLite database only. Use synthetic reports and a mocked publisher. Never use production secrets, create public test issues or publish test images.

## Optional GitHub sign-in

Players can continue anonymously. Signing in allows a separate choice to post as the signed-in GitHub account. It does not publish a draft or change the screenshot and input review requirements. Never silently switch authors when a session expires.

For the signed issue handler, apply `migrations/0002_feedback_github.sql` after the initial migration. Include `githubLogin` matching the reviewed session in the signed POST. HTTP 201 with the issue number confirms direct publication. The publisher handles signed screenshots separately through `claimImage` and must never create another issue from a signed report. Anonymous submissions still use HTTP 202.

### Operator setup

Register a [GitHub App](https://docs.github.com/en/apps/creating-github-apps/registering-a-github-app/registering-a-github-app) with only Issues write and GitHub's required metadata read access. Disable webhooks and install only on `ubermuda/montreal-drift`. Use the homepage `https://montreal-drift.pages.dev` and callback `https://montreal-drift.pages.dev/api/github/callback`. Keep expiring user access tokens enabled. The [GitHub App user authorization flow](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-a-user-access-token-for-a-github-app) can ignore the repository restriction if access is missing, so also limit installation permissions.

Set three production Pages secrets. Never supply them to preview builds, Vite, browser code or the issue publisher.

- `GITHUB_APP_CLIENT_ID` holds the client ID, distinct from the numeric app ID.
- `GITHUB_APP_CLIENT_SECRET` holds the matching OAuth client secret. No private signing key is needed.
- `SESSION_SECRET` holds 32 independent random bytes encoded as 64 lowercase hexadecimal characters. Rotation invalidates sessions and pending sign-ins. Never reuse the outbox secret.

### Browser contract

- GET `/api/github/session` returns only `available` and `login`. The production origin and all three settings are required. Other origins or missing settings leave anonymous reporting available.
- Open a popup by submitting a same-origin POST form to `/api/github/login`. A ten-minute encrypted, HttpOnly flow cookie binds state and PKCE to the browser. The [callback](../functions/api/github/%5Baction%5D.js) exchanges the code on the server with repository ID `1515636757`, verifies repository identity and fetches the account login.
- The popup signals completion with a same-origin `mtl-github` message and attempts to close. Check the session endpoint for the authoritative account, including when popup isolation blocks messaging. Keep drafts in the game. Send credentials only when the player explicitly posts under their account.
- The [session](../src/feedback/github-session.js) lasts at most 30 minutes in a Secure, HttpOnly, SameSite=Strict host cookie. The server discards refresh tokens. Never store tokens in D1, UI state, diagnostics or browser storage.
- POST `/api/github/logout` from the game clears both cookies and attempts [GitHub token revocation](https://docs.github.com/en/rest/apps/oauth-applications#delete-an-app-token). Sign-out is local if revocation fails. Players can also revoke app access in GitHub settings.

Run `node --test test/github-auth.test.js` for mocked sign-in, session expiry, origin checks and sign-out. Use synthetic credentials only.

### Immediate screenshot links

The signed preview links to `/api/feedback/image/<report UUID>/<SHA-256>.jpg`. On a confirmed public issue, the route reads the matching D1 row by primary key and verifies the reviewed link and byte digest. It serves a single-scan baseline JPEG with all application and comment segments removed, a fixed content type, MIME sniffing disabled and a sandbox policy. This structural check does not decode pixels. The archival publisher still decodes and re-encodes each screenshot and verifies the saved bytes.

A request racing issue confirmation waits briefly and receives no upload if publication is still pending. After the worker acknowledges the archived image and clears the original, the same link redirects to the fixed digest on the public image branch. The redirect continues to work when the queue record expires. Anonymous reports retain the direct archive link because the worker uploads those images before creating the issue. Sign-in changes regenerate the preview before publishing.
