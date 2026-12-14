# Deploying the ask2mail front-end

The site is static: `index.html`, `style.css`, `app.js`, `_headers` and an optional `founder.jpg`. No build step.
**Before deploying, delete or move the `shot-*.png` test screenshots out of `site/`. They are about 5 MB and are not part of the site. `ask2mail-live.zip` already leaves them out.**
The backend URL is set in `app.js` (`API_BASE`) and in the CSP `connect-src` in `index.html`. If the Worker moves, change both.
Add a square photo named `founder.jpg` next to `index.html`. Without it, the page shows a "P" monogram.

## A) Cloudflare Pages via Wrangler (CLI)
```bash
cd ask2mail            # folder containing wrangler.toml and site/
npx wrangler login     # opens browser, one-time
npx wrangler pages project create ask2mail --production-branch main   # first time only
npx wrangler pages deploy site --project-name ask2mail
```
The site goes live at `https://ask2mail.pages.dev`. To add a custom domain, open Pages → ask2mail → Custom domains.

## B) Cloudflare Pages dashboard (drag and drop)
1. Go to dash.cloudflare.com → Workers & Pages → Create → Pages → "Upload assets".
2. Name the project `ask2mail` and drag the contents of `site/` (or `ask2mail-live.zip`) into the upload box.
3. Click Deploy. To update later, open the project → "Create new deployment" and upload again.

## C) GitHub Pages
1. Create a repo and put the files from `site/` at the repo root (or in `/docs`).
2. Go to Settings → Pages → Source: "Deploy from a branch" → `main` / root (or `/docs`) → Save.
3. The site goes live at `https://<user>.github.io/<repo>/`. GitHub Pages ignores `_headers`. The CSP meta tag in `index.html` still applies.
