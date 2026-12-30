# Private player feedback

The [Pages Function](../functions/api/feedback.js) accepts a same-origin JSON POST to `/api/feedback` only. Send it when the player explicitly submits. Never replay drafts automatically. No GitHub login, forwarding, public lookup or remote issue creation. A static host or plain Vite cannot store reports. Keep the draft available if storage fails.

## Contract

- Require `type` (`bug` or `model`), `title` (1–120 characters) and `details` (1–2400). Lengths use JavaScript string units before trimming.
- Optional fields are `location` (200), `siteId` (180), `position` (finite numeric `x`, `z` and `heading` in game coordinates) and an empty `website` honeypot. A model request needs at least one location, position or site ID. Do not include device coordinates or personal information.
- A stored report returns HTTP 201 and `{ "ok": true, "id": "<random UUID>" }`. Treat only a successful receipt as confirmation. Failures return `{ "ok": false, "error": "…" }`. Check fields (400), origin (403), method (405), 24 KiB body limit (413), JSON type (415), duplicates or quotas (429), and storage availability (503).
- The inbox stores submitted fields, ID and creation time only. The handler does not record IP addresses, cookies or user agents. Players can still type identifying information. Treat every report as confidential, untrusted text. Hosting infrastructure may have separate logs.
- [D1 batches](https://developers.cloudflare.com/d1/worker-api/d1-database/) combine cleanup and a conditional insert. Limits apply across the entire inbox, with 30 accepted reports per rolling minute, 1,000 per rolling day and a 60-second exact duplicate window. No visitor tracking. A busy sender can exhaust shared capacity. Origin and honeypot checks cannot authenticate a client.

## Setup for the authorized operator

Use a dedicated private D1 database. Review and apply [0001_feedback.sql](../migrations/0001_feedback.sql) to the intended database before enabling submissions. Add the [Pages D1 binding](https://developers.cloudflare.com/pages/functions/bindings/) named `FEEDBACK_DB` while preserving all other bindings and routes. Leave preview unbound or use an isolated test database. Never expose production feedback to preview code. Missing binding or schema returns 503. No credentials or database identifiers belong in the client or repository.

## Private triage and retention

Only authorized maintainers should use an authenticated [Wrangler CLI](https://developers.cloudflare.com/d1/cli-commands/) in a private terminal. Verify the account and database first. The following **remote reads** list recent receipts and inspect a single report. Supply the database name in `FEEDBACK_DATABASE` and substitute only a validated UUID for the placeholder. Keep JSON output private. Never execute report text, render it as HTML, paste it into shell commands, or publish raw reports.

```sh
wrangler d1 execute "$FEEDBACK_DATABASE" --remote --json --command "SELECT id, datetime(created_at,'unixepoch') AS utc, type FROM feedback WHERE created_at > unixepoch()-2592000 ORDER BY created_at DESC LIMIT 50"
wrangler d1 execute "$FEEDBACK_DATABASE" --remote --json --command "SELECT * FROM feedback WHERE id = 'RECEIPT_UUID' AND created_at > unixepoch()-2592000"
```

The active inbox window is 30 days. Each valid submission batch deletes older records. During quiet periods, rows can remain until cleanup. During private triage, run the same authorized purge against the verified database with `DELETE FROM feedback WHERE created_at <= unixepoch()-2592000`. No scheduled deletion is installed. The window describes the application table only, independent of provider backup policies.

## Local checks

Run `node --test test/feedback-api.test.js` on Node 24 for in-memory SQLite checks of the actual migration and handler. For a Pages smoke test use `npm run build` then `wrangler pages dev dist --ip 127.0.0.1 --port 23913 --d1 FEEDBACK_DB --persist-to node_modules/feedback-local`. Use only synthetic reports on localhost. Without the schema, expect 503. After a first local request, stop the emulator, identify the feedback database inside that fresh local D1 directory (exclude metadata), apply the migration with `sqlite3 "$LOCAL_DB_FILE" < migrations/0001_feedback.sql`, and restart with the same flags. Expect 201, then 429 for an immediate identical repeat and 405 for GET. Never test against a live inbox.
