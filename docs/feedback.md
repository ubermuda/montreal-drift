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

Apply [the migration](../migrations/0001_feedback.sql) to the dedicated production database before enabling submissions. [Wrangler configuration](../wrangler.toml) binds `FEEDBACK_DB` exclusively to production. Configure the same high-entropy secret separately in production Pages and the trusted GitHub Actions publisher. Never grant preview builds access to production bindings. Rotate both secret copies together.

The queue has shared limits of 30 submissions per minute, 60 per rolling day and 1,800 retained rows. Matching text, page and coordinates are suppressed for 60 seconds even after a retake. These controls limit accepted storage, not request volume. One sender can exhaust capacity. The handler records no IP, cookies or user agent. Infrastructure logs are separate. Treat all submissions as untrusted.

Claims exclude rows older than 30 days. Valid submission batches purge older rows. During idle periods they remain until the next cleanup. Authorized operators can run `DELETE FROM feedback_outbox WHERE created_at <= unixepoch()-2592000` privately in the verified database. This policy only covers the queue. Public issues, images and provider backups are independent.

## Local checks

Run `node --test test/feedback-api.test.js` on Node 24. The tests use in-memory SQLite, the real migration, and synthetic evidence. To test routes, build with `npm run build`, then use `wrangler pages dev dist --local --ip 127.0.0.1 --port 23913 --d1 FEEDBACK_DB --persist-to node_modules/feedback-local` with a disposable local secret. Apply the migration to the fresh local D1 SQLite database only. Use synthetic reports and a mocked publisher. Never use production secrets, create public test issues or publish test images.
