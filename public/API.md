# ask2mail backend API (as probed live on 2026-11-29)

Base URL: `https://ask2mail.rampylion65.workers.dev`
CORS: `Access-Control-Allow-Origin: *`, methods `GET,POST,DELETE,OPTIONS`, headers `Content-Type,Authorization`.
All responses are JSON. Errors look like `{"error":"message"}`. Unknown routes → `404 {"error":"Not found"}`.
Auth: none. The inbox **id** (a UUID) works as the secret, so anyone who has the id can read that inbox.

| Method | Path | Body | Success | Errors |
|---|---|---|---|---|
| GET | `/api/health` | – | `200 {"status":"ok","domains":[...]}` | |
| GET | `/api/domains` | – | `200 ["ask2mail.com","snowimail.com","eatdrink.rest","brandly.sbs"]` | |
| POST | `/api/inboxes` | `{"username"?: string, "domain"?: string}` | `200 Inbox` | `409 {"error":"Address already in use. Try another username."}` |
| GET | `/api/inboxes/:id` | – | `200 Inbox` (includes `messages`) | `404 {"error":"Inbox not found or expired"}` |\n| DELETE | `/api/inboxes/:id` | – | `200 {"ok":true,"deleted":true}` (permanently deletes inbox and messages) | `404 {"error":"Inbox not found or expired"}` |
| POST | `/api/inboxes/password` | `{"id": string, "password": string (≥8)}` | stores a PBKDF2-SHA-256 password hash and salt | `400 {"error":"Use at least 8 characters for the inbox password."}`, `404 {"error":"Inbox not found"}` |
| POST | `/api/restore` | `{"address": string, "password": string}` | expected `200 Inbox` (not reachable, since no password can be saved) | `400 {"error":"No restoration password was saved for this inbox"}`, `404 {"error":"Inbox not found or expired"}` |

`Inbox` = `{ "id": "uuid", "address": "name@domain", "createdAt": 1795956361233, "expiresAt": 1796561161233, "messages": [] }`
(times are epoch ms; inboxes expire after 7 days.)

How the server treats usernames: it lowercases them, strips any character outside `a-z 0-9 . _ -`, and cuts them to 32 characters. Leaving out the username gives you `user####`. If you send an unknown `domain`, it silently falls back to `ask2mail.com`. The `password` field on create is ignored.

## Message shape: not confirmed
No test email was sent, so no inbox was seen with a message in it. The MX records point to third-party catch-all services (`ask2mail.com` and `snowimail.com` → `mail.spammail.org`; `eatdrink.rest` and `brandly.sbs` → `smtp.catchmail.io`). Catchmail's own list items look like `{id, mailbox, from, subject, date, size}`.
`app.js → normMsg()` reads these field names, whichever are present: id/messageId · from/sender (string or `{name,address}`) · subject · date/receivedAt/createdAt/timestamp · text/textBody/body · html/htmlBody. Once a real message arrives, check the real shape and simplify `normMsg()` if you like.

## Backend issues found
1. Password creation and restore are implemented in the current Worker source, but must be tested against the deployed Worker before launch.
2. Uncaught errors in general don't get CORS headers. Wrap the handler in try/catch and always return JSON with CORS headers.
3. Unknown `domain` values are silently replaced with `ask2mail.com`. They should return 400.
4. `/api/inboxes/<id>/<anything>` is treated as the id ("Inbox not found or expired") instead of returning a 404 route error.
5. DELETE `/api/inboxes/:id` now permanently deletes the inbox and its messages. Access is based on possession of the inbox UUID, so treat that ID as a secret.
6. Privacy: `eatdrink.rest` and `brandly.sbs` use catchmail.io's public API. Anyone who knows an address can read its mail at `https://api.catchmail.io/api/v1/mailbox?address=...` without the ask2mail id. Unless the domain is set up as private on catchmail, these inboxes are not private.
7. There's no rate limiting visible on `POST /api/inboxes`, so anyone can create unlimited inboxes.


## Native incoming email

Cloudflare Email Routing invokes the Worker's `email(message, env, ctx)` handler. The handler matches `message.to` to an active inbox in D1, parses common plain-text/HTML MIME bodies, and inserts the message into `messages`. No HTTP webhook or `INBOUND_SECRET` is needed for this native route. Configure the domain's existing catch-all Email Routing rule to **Send to a Worker** and select this deployed Worker. If the catch-all rule is configured as Drop, messages will continue to appear as Dropped in Email Logs.
