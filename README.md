# Ask2Mail – Premium VIP Temporary Email SaaS

Upgraded production-ready temporary email platform with free tier and manually approved VIP memberships.

## Existing Free Domains (always available)
- ask2mail.com
- snowimail.com
- eatdrink.rest
- brandly.sbs

New domains added via admin are VIP-only by default and never appear to free users.

## Setup

1. `npm install`
2. `npx wrangler login`
3. Create D1 database if needed: `npm run db:create` (update database_id in wrangler.toml)
4. Apply all migrations (including VIP):  
   `npm run db:migrate:local`  
   `npm run db:migrate:remote`
5. Set secret: `npx wrangler secret put INBOUND_SECRET`
6. Deploy Worker: `npm run deploy`
7. Deploy frontend (public/) to Cloudflare Pages.
8. Update `API_BASE` in `public/app.js` if your Worker URL differs, and update the CSP `connect-src` in `index.html` accordingly.

## First Admin Setup

If no admin exists, call once:

```
POST /api/admin/setup
{ "username": "admin", "password": "your-strong-password" }
```

Then login via the Admin page on the website.

## VIP Account Creation

1. Login to Admin panel.
2. Create VIP user: choose package ($9 or $17), set expiry, assign eligible domains.
3. User logs in with username/password.
4. Public cannot self-register. Direct them to Instagram DM: https://ig.me/m/traderpasang (@traderpasang)

## Domain Management

- Admin adds domain → system stores in D1 (VIP-only).
- Configure DNS / Cloudflare Email Routing (MX or catch-all to Worker).
- Admin marks DNS verified and email ready, activates domain.
- Assign domain to one or both packages via package_domains.
- Assign specific domains to individual VIP users (must be package-eligible).

Free domains cannot be deleted.

## Custom Domains (VIP)

VIP users can add custom domains up to the limit of their package (10 for both current packages). Ownership verification via TXT token + Email Routing configuration required before use.

## Subscription Expiry

When a subscription expires, VIP login and VIP-domain access are restricted. Free domains and existing inboxes continue to work. Admin can renew by updating expiry date.

## Security

- Passwords hashed with PBKDF2-SHA256 (180k iterations).
- Sessions via secure HttpOnly SameSite=None cookies + optional Bearer token.
- Admin and VIP endpoints require valid session.
- Parameterized queries throughout.
- No hardcoded admin credentials.

## Cloudflare Email Routing

For each domain (free or VIP):

1. Enable Email Routing on the domain in Cloudflare.
2. Set catch-all rule to **Send to a Worker** → select this `ask2mail` Worker.
3. Admin marks the domain `email_ready` after testing.

Existing inbound email processing and MIME parsing are preserved.

## Testing Checklist

- Free user can create inbox on the four original domains.
- Free user cannot see or use VIP-only domains.
- Admin can add, verify, activate, and assign domains.
- $9 / $17 users only see their assigned eligible domains.
- Custom domain limits enforced.
- Expired VIP loses access to VIP features.
- Existing inbox receive and password restore still work.

## Notes

- Package limits and prices are editable in the admin panel (not hardcoded).
- Domain visibility is strictly controlled: only the four seeded free domains are public.
- For production, consider adding rate limiting (e.g. via Cloudflare Rate Limiting or simple DB counters) and stricter CORS origins once the Pages domain is known.
