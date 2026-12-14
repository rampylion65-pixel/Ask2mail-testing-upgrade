/* ask2mail — production front-end (vanilla JS, no dependencies)
 * Backend: Cloudflare Worker at API_BASE (see API.md)
 * ------------------------------------------------------------------
 *   1. icons   2. store (localStorage)   3. api (real backend)
 *   4. ui helpers   5. pages   6. actions/events   7. router
 * ------------------------------------------------------------------ */
(() => {
  "use strict";

  const API_BASE = "https://ask2mail.rampylion65.workers.dev";
  const DAY = 864e5;
  const RETENTION_DAYS = 7;
  const FALLBACK_DOMAINS = ["ask2mail.com"];
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* ================================================================
   * 1. ICONS
   * ================================================================ */
  const svg = (p, extra = "") => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${p}</svg>`;
  const I = {
    plus: svg('<path d="M12 5v14M5 12h14"/>'),
    reuse: svg('<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v4.5h4.5"/><path d="M12 8v4l2.5 2"/>'),
    refresh: svg('<path d="M20 11a8 8 0 0 0-14.7-4.3L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.7 4.3L20 16"/><path d="M20 20v-4h-4"/>'),
    copy: svg('<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5"/>'),
    mail: svg('<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M3.5 7l8.5 6.2L20.5 7"/>'),
    lock: svg('<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>'),
    unlock: svg('<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 7.6-1.7"/>'),
    key: svg('<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l2.5 2.5M15 8l2 2"/>'),
    user: svg('<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/>'),
    shield: svg('<path d="M12 2.8l7.5 2.9v5.6c0 4.7-3.1 8.4-7.5 9.9-4.4-1.5-7.5-5.2-7.5-9.9V5.7L12 2.8z"/><path d="M8.8 12.2l2.2 2.2 4.3-4.5"/>'),
    trash: svg('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
    clock: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
    back: svg('<path d="M15 5l-7 7 7 7"/>'),
    search: svg('<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>'),
    chev: svg('<path d="M6 9l6 6 6-6"/>'),
    check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
    alert: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v5.5M12 16.5h.01"/>'),
    nosign: svg('<circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 11-5.7"/><path d="M16 17l4 4M20 17l-4 4"/>'),
    burn: svg('<path d="M12 21c-3.9 0-6.5-2.6-6.5-6 0-3.4 2.6-5.4 4-8.5 1 2.2 2.3 3 3.5 3.3-.3-2.3.5-4.6 2.5-6.8.3 3.6 3 5.8 3 10 0 4.4-2.7 8-6.5 8z"/>'),
    globe: svg('<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.6 3.5 5.4 3.5 8.5s-1 5.9-3.5 8.5c-2.5-2.6-3.5-5.4-3.5-8.5s1-5.9 3.5-8.5z"/>'),
    server: svg('<rect x="4" y="4" width="16" height="7" rx="1.5"/><rect x="4" y="13" width="16" height="7" rx="1.5"/><path d="M8 7.5h.01M8 16.5h.01"/>'),
    x: svg('<path d="M6 6l12 12M18 6L6 18"/>')
  };
  const ENVELOPE = `<svg class="env" viewBox="0 0 150 110" aria-hidden="true">
    <defs><linearGradient id="eg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6e2b0"/><stop offset=".5" stop-color="#d3ad66"/><stop offset="1" stop-color="#8f6a2c"/></linearGradient>
    <linearGradient id="ef" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbeccb"/><stop offset="1" stop-color="#b98f48"/></linearGradient></defs>
    <rect x="5" y="8" width="140" height="94" rx="10" fill="url(#eg)"/>
    <path d="M7 98l52-42M143 98L91 56" stroke="#7a5a26" stroke-opacity=".5" stroke-width="2" fill="none"/>
    <path d="M7 14l68 50 68-50" fill="url(#ef)" stroke="#7a5a26" stroke-opacity=".45" stroke-width="2"/>
    <rect x="5" y="8" width="140" height="94" rx="10" fill="none" stroke="#fff3d6" stroke-opacity=".55"/></svg>`;

  /* ================================================================
   * 2. STORE  (localStorage — only non-secret state; never passwords)
   * ================================================================ */
  const KEY = "ask2mail:v2";
  const defaults = () => ({
    current: null,          // { id, address, createdAt, expiresAt }
    saved: [],              // [{ id, address, createdAt, expiresAt, hasPassword, lastUsed }]
    messages: {},           // { [inboxId]: Message[] }  (normalised cache)
    read: {},               // { [msgKey]: true }
    domains: FALLBACK_DOMAINS.slice(),
    settings: { domain: FALLBACK_DOMAINS[0], interval: 10, autoRefresh: true }
  });
  let S;
  try { S = Object.assign(defaults(), JSON.parse(localStorage.getItem(KEY) || "{}")); }
  catch { S = defaults(); }
  S.settings = Object.assign(defaults().settings, S.settings || {});
  if (!Array.isArray(S.saved)) S.saved = [];
  localStorage.removeItem("ask2mail:v1"); // old demo data (stub inboxes, local hashes)
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { toast("Could not save to this browser", true); } };
  const findSaved = (addr) => S.saved.find((x) => x.address === addr);
  const isExpired = (box) => !box || Date.now() > box.expiresAt;
  const live = () => (S.current && !isExpired(S.current) ? S.current : null);

  /* ================================================================
   * 3. API — real Cloudflare Worker backend (documented in API.md)
   * ================================================================ */
  class ApiError extends Error { constructor(msg, status) { super(msg); this.status = status; } }

  async function request(path, { method = "GET", body, timeout = 15000 } = {}) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), timeout);
    let res;
    try {
      res = await fetch(API_BASE + path, {
        credentials: "include",
        method, signal: ctl.signal, cache: "no-store",
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined
      });
    } catch (e) {
      throw new ApiError(e.name === "AbortError" ? "The server took too long to answer. Try again." : "Can't reach the ask2mail server. Check your connection.", 0);
    } finally { clearTimeout(t); }
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { /* non-JSON (e.g. Cloudflare error page) */ }
    if (!res.ok) {
      const msg = (data && (data.error || data.message)) ||
        (res.status >= 500 ? `Server error (${res.status}). Please try again later.` : `Request failed (${res.status})`);
      throw new ApiError(msg, res.status);
    }
    return data;
  }

  const api = {
    /** GET /api/health -> { status:"ok", domains:[...] } */
    health: () => request("/api/health", { timeout: 8000 }),
    /** GET /api/domains -> ["ask2mail.com", ...] */
    listDomains: () => request("/api/domains"),
    /** POST /api/inboxes { username?, domain? } -> Inbox ; 409 if the address is taken */
    createInbox: (username, domain) => request("/api/inboxes", { method: "POST", body: { username: username || undefined, domain } }),
    /** GET /api/inboxes/:id -> Inbox (with messages) ; 404 if expired/unknown */
    getInbox: (id) => request("/api/inboxes/" + encodeURIComponent(id)),
    /** DELETE /api/inboxes/:id -> permanently deletes inbox and messages */
    deleteInbox: (id) => request("/api/inboxes/" + encodeURIComponent(id), { method: "DELETE" }),
    /** POST /api/inboxes/password { id, password } -> saves restore password (min 8 chars) */
    setPassword: (id, password) => request("/api/inboxes/password", { method: "POST", body: { id, password } }),
    /** POST /api/restore { address, password } -> Inbox */
    restore: (address, password) => request("/api/restore", { method: "POST", body: { address, password } })
  };

  /** Inbox from the server -> local shape */
  function normInbox(d) {
    if (!d || !d.id || !d.address) throw new ApiError("Unexpected response from server", 0);
    return { id: String(d.id), address: String(d.address).toLowerCase(), createdAt: +d.createdAt || Date.now(), expiresAt: +d.expiresAt || Date.now() + RETENTION_DAYS * DAY };
  }
  /** Message shapes vary by provider; accept the common field names defensively. */
  function normMsg(m, i) {
    const pick = (...k) => { for (const x of k) if (m[x] != null && m[x] !== "") return m[x]; return ""; };
    let from = pick("from", "sender", "fromAddress", "from_address");
    if (typeof from === "object") from = from.name ? `${from.name} <${from.address || ""}>` : (from.address || from.text || "");
    if (Array.isArray(from)) from = from.map((f) => f.address || f).join(", ");
    from = String(from);
    const mt = from.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/);
    const fromName = (mt && mt[1].trim()) || (mt ? mt[2] : from) || "Unknown sender";
    const fromAddr = mt ? mt[2] : from;
    const dateRaw = pick("receivedAt", "date", "createdAt", "timestamp", "received_at", "time");
    let at = typeof dateRaw === "number" ? (dateRaw < 1e12 ? dateRaw * 1000 : dateRaw) : Date.parse(dateRaw);
    if (!isFinite(at)) at = Date.now();
    const html = String(pick("html", "htmlBody", "body_html", "bodyHtml") || "");
    let text = String(pick("text", "textBody", "body_text", "bodyText", "plain", "body", "content", "intro", "preview") || "");
    if (!text && html) text = htmlToText(html);
    const subject = String(pick("subject", "title") || "(no subject)");
    const id = String(pick("id", "messageId", "message_id", "_id") || `${at}-${i}-${subject.slice(0, 20)}`);
    return { id, from: fromName, fromAddr, subject, at, text, html, code: findCode(subject + "\n" + text) };
  }
  function htmlToText(html) {
    const doc = new DOMParser().parseFromString(html, "text/html"); // inert document: no scripts run
    doc.querySelectorAll("style,script,head").forEach((n) => n.remove());
    return (doc.body ? doc.body.textContent : "").replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n\n").trim();
  }
  function findCode(s) {
    if (!/code|otp|verif|passcode|pin|one[- ]time|confirm/i.test(s)) return "";
    const m = s.match(/(?<![\d#])(\d{4,8})(?!\d)/) || s.match(/\b([A-Z0-9]{6})\b(?=[^a-z]*$|\s)/);
    return m && /\d/.test(m[1]) ? m[1] : "";
  }

  /* ================================================================
   * 4. UI HELPERS
   * ================================================================ */
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  let toastT;
  function toast(msg, err = false) {
    const t = $("#toast");
    t.className = err ? "err" : "";
    t.innerHTML = (err ? I.alert : I.check) + `<span>${esc(msg)}</span>`;
    void t.offsetWidth; t.classList.add("show");
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), err ? 4200 : 2600);
  }
  async function copy(text, label = "Copied") {
    try {
      if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(text);
      else { const ta = Object.assign(document.createElement("textarea"), { value: text }); ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.append(ta); ta.select(); document.execCommand("copy"); ta.remove(); }
      toast(label);
    } catch { toast("Couldn't copy — select and copy manually", true); }
  }
  function confirmBox(title, text, okLabel = "Confirm") {
    return new Promise((resolve) => {
      const m = document.createElement("div");
      m.className = "modal"; m.setAttribute("role", "dialog"); m.setAttribute("aria-modal", "true"); m.setAttribute("aria-labelledby", "mt");
      m.innerHTML = `<div class="card fade"><h2 id="mt">${esc(title)}</h2><p>${esc(text)}</p><div class="row" style="justify-content:flex-end"><button class="btn ghost sm" data-x>Cancel</button><button class="btn danger sm" data-ok>${esc(okLabel)}</button></div></div>`;
      const prev = document.activeElement;
      const done = (v) => { m.remove(); document.removeEventListener("keydown", onKey); prev && prev.focus && prev.focus(); resolve(v); };
      const onKey = (e) => { if (e.key === "Escape") done(false); };
      m.addEventListener("click", (e) => { if (e.target === m || e.target.closest("[data-x]")) done(false); if (e.target.closest("[data-ok]")) done(true); });
      document.addEventListener("keydown", onKey);
      document.body.append(m); $("[data-x]", m).focus();
    });
  }
  const fmtDate = (t) => new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
  const fmtTime = (t) => { const d = Date.now() - t; if (d < 6e4) return "Just now"; if (d < 36e5) return Math.floor(d / 6e4) + " min ago"; if (d < DAY) return Math.floor(d / 36e5) + " h ago"; return fmtDate(t); };
  function left(ms) {
    if (ms <= 0) return "Expired";
    const d = Math.floor(ms / DAY), h = Math.floor(ms % DAY / 36e5), m = Math.floor(ms % 36e5 / 6e4), s = Math.floor(ms % 6e4 / 1e3);
    return d ? `${d}d ${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m` : `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  function textBodyHTML(text, code) {
    let safe = esc(text);
    safe = safe.replace(/\bhttps?:\/\/[^\s<>"']+/g, (u) => `<a href="${u}" target="_blank" rel="noopener noreferrer nofollow">${u}</a>`);
    return code ? safe.split(code).join(`<span class="code-inline">${esc(code)}</span>`) : safe;
  }
  /** HTML mail is shown in a fully sandboxed iframe: no scripts, no same-origin, no forms. */
  function htmlFrame(html) {
    const csp = "default-src 'none'; img-src https: data:; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https: data:";
    const doc = `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}"><base target="_blank"><style>body{margin:0;padding:16px;font:14px/1.5 system-ui,sans-serif;color:#1b1712;background:#fbf8f2;word-wrap:break-word}img{max-width:100%;height:auto}</style></head><body>${html}</body></html>`;
    return `<iframe class="mail-frame" title="Email content" sandbox="allow-popups allow-popups-to-escape-sandbox" referrerpolicy="no-referrer" srcdoc="${esc(doc)}"></iframe>`;
  }

  /* ================================================================
   * 5. PAGES
   * ================================================================ */
  const main = $("#main");
  let view = { tab: "all", open: null, busy: false, loading: false, error: "", q: "", html: true };
  let pollT = null, pollBusy = false;
  const msgKey = (m) => (S.current ? S.current.id : "") + ":" + m.id;
  const domainList = () => (S.domains && S.domains.length ? S.domains : FALLBACK_DOMAINS);

  function setCurrent(box) {
    S.current = { id: box.id, address: box.address, createdAt: box.createdAt, expiresAt: box.expiresAt };
    const ex = findSaved(box.address);
    if (ex) Object.assign(ex, { id: box.id, createdAt: box.createdAt, expiresAt: box.expiresAt, lastUsed: Date.now() });
    else S.saved.unshift({ ...S.current, hasPassword: false, lastUsed: Date.now() });
    view.open = null; view.tab = "all"; view.error = "";
    save();
  }

  /* ---------- Inbox ---------- */
  function heroHTML() {
    const c = live();
    const doms = domainList();
    const sel = doms.includes(S.settings.domain) ? S.settings.domain : doms[0];
    const opts = doms.map((d) => `<option value="${esc(d)}" ${d === sel ? "selected" : ""}>@${esc(d)}</option>`).join("");
    const createRow = `
      <div class="row">
        <div class="field combo">
          <div class="u"><label class="mini" for="uname">Optional username</label><input id="uname" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="e.g. travelbox" maxlength="32"></div>
          <div class="d"><label class="sr" for="dom">Domain</label><select id="dom">${opts}</select>${I.chev}</div>
        </div>
        <button class="btn primary" id="newBtn" ${view.busy ? "disabled" : ""}>${I.plus}New inbox</button>
        <button class="btn" id="reuseBtn">${I.reuse}Reuse old inbox</button>
      </div>`;
    const sv = c && findSaved(c.address);
    const top = c
      ? `<div class="eyebrow">Your private inbox · active</div>
         <div class="addr-big" id="addr">${esc(c.address)}</div>
         <p class="lead">Expires in <b id="cd" style="font-variant-numeric:tabular-nums">${left(c.expiresAt - Date.now())}</b> · created ${fmtDate(c.createdAt)}</p>
         <div class="row" style="margin-bottom:18px"><button class="btn primary" id="copyAddr">${I.copy}Copy address</button>
         <a class="btn" href="#security">${I.lock}${sv && sv.hasPassword ? "Change password" : "Set restore password"}</a></div>
         <div class="new-inbox-panel"><div class="eyebrow" style="margin-bottom:10px">Need another address?</div>${createRow}</div>`
      : `<div class="eyebrow">Your private inbox</div>
         <h1>Create your inbox</h1>
         <p class="lead">Create a private temporary address in seconds.</p>${createRow}`;
    return `<section class="card hero fade" aria-labelledby="heroT">
      <div><span class="sr" id="heroT">Inbox</span>${top}<div class="status" id="status" aria-live="polite">${statusHTML()}</div></div>
      <div class="ring-wrap">${ringHTML(c)}
        <div class="chips"><span class="chip">${I.nosign}No sign-up</span><span class="chip">${I.lock}Encrypted</span><span class="chip">${I.burn}Auto-delete</span></div>
      </div></section>`;
  }
  function statusHTML() {
    if (view.busy) return `<span class="dot busy"></span>Working…`;
    if (view.error) return `<span class="dot err"></span>${esc(view.error)}`;
    if (live()) return `<span class="dot"></span>${S.settings.autoRefresh ? `Live · checking every ${S.settings.interval}s` : "Auto-refresh off"}`;
    return `<span class="dot"></span>Ready`;
  }
  function ringHTML(c) {
    const r = 80, C = 2 * Math.PI * r;
    const ms = c ? c.expiresAt - Date.now() : RETENTION_DAYS * DAY;
    const frac = Math.max(0, Math.min(1, ms / (RETENTION_DAYS * DAY)));
    const days = Math.max(0, Math.ceil(ms / DAY));
    return `<div class="ring" role="img" aria-label="${c ? days + " days left" : RETENTION_DAYS + " day retention"}">
      <svg viewBox="0 0 176 176"><defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6e2b0"/><stop offset="1" stop-color="#b8893e"/></linearGradient></defs>
      <circle cx="88" cy="88" r="${r}" fill="none" stroke="rgba(226,196,132,.12)" stroke-width="4"/>
      <circle id="ringArc" cx="88" cy="88" r="${r}" fill="none" stroke="url(#rg)" stroke-width="4" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - frac)}"/></svg>
      <div class="val"><b id="ringDays">${days} day${days === 1 ? "" : "s"}</b><span>${c ? "Remaining" : "Retention"}</span>${c ? `<small id="ringCd">${left(ms)}</small>` : ""}</div></div>`;
  }

  function inboxCardHTML() {
    const c = live();
    const head = `<div class="card-head"><h2>Inbox</h2><div class="toolbar">
      <label class="switch"><input type="checkbox" id="autoR" ${S.settings.autoRefresh ? "checked" : ""}><span class="track"></span>Auto-refresh</label>
      <button class="btn sm" id="refBtn" ${c && !view.loading ? "" : "disabled"} aria-busy="${view.loading}">${I.refresh}${view.loading ? "Checking…" : "Refresh"}</button></div></div>`;
    if (!c) return `<section class="card fade" id="inboxCard">${head}<div class="empty">${ENVELOPE}<h3>Your inbox is waiting</h3><p>Create an inbox to receive messages here.</p></div></section>`;
    const all = S.messages[c.id] || [];
    if (view.open) {
      const m = all.find((x) => x.id === view.open);
      if (m) return `<section class="card fade" id="inboxCard">${head}${viewerHTML(m)}</section>`;
      view.open = null;
    }
    const unread = all.filter((m) => !S.read[msgKey(m)]);
    const list = view.tab === "unread" ? unread : all;
    const tabs = `<div class="tabs" role="tablist"><button role="tab" data-tab="all" aria-selected="${view.tab === "all"}">All (${all.length})</button><button role="tab" data-tab="unread" aria-selected="${view.tab === "unread"}">Unread (${unread.length})</button></div>`;
    const body = list.length
      ? `<ul class="msgs">${list.map((m) => `<li><button class="msg ${S.read[msgKey(m)] ? "" : "unread"}" data-open="${esc(m.id)}">
          <span class="av" aria-hidden="true">${esc((m.from[0] || "?").toUpperCase())}</span>
          <span class="meta"><span class="from">${esc(m.from)}${m.code ? ` <span class="badge">Code</span>` : ""}</span><span class="subj" style="display:block">${esc(m.subject)}</span><span class="prev" style="display:block">${esc(m.text.replace(/\s+/g, " ").slice(0, 110))}</span></span>
          <span class="time">${fmtTime(m.at)}</span></button></li>`).join("")}</ul>`
      : `<div class="empty">${ENVELOPE}<h3>${all.length ? "All caught up" : "Your inbox is waiting"}</h3><p>${all.length ? "No unread messages." : `Messages sent to <b>${esc(c.address)}</b> will appear here automatically.`}</p></div>`;
    return `<section class="card fade" id="inboxCard">${head}${tabs}${body}</section>`;
  }
  function viewerHTML(m) {
    const showHtml = m.html && view.html;
    return `<div class="viewer">
      <div class="row" style="justify-content:space-between"><button class="btn ghost xs" id="backBtn">${I.back}Back to inbox</button>
        ${m.html ? `<div class="tabs" role="tablist" style="margin:0"><button role="tab" data-fmt="html" aria-selected="${!!showHtml}">Formatted</button><button role="tab" data-fmt="text" aria-selected="${!showHtml}">Plain text</button></div>` : ""}</div>
      <div class="vh"><div><h3>${esc(m.subject)}</h3><div class="muted" style="font-size:13px;word-break:break-all">${esc(m.from)}${m.fromAddr && m.fromAddr !== m.from ? ` &lt;${esc(m.fromAddr)}&gt;` : ""} · ${esc(new Date(m.at).toLocaleString())}</div></div></div>
      ${m.code ? `<div class="code-box"><div><div class="eyebrow" style="margin-bottom:8px">Verification code</div><div class="code">${esc(m.code)}</div></div><button class="btn primary sm" data-copy="${esc(m.code)}" data-label="Code copied">${I.copy}Copy code</button></div>` : ""}
      ${showHtml ? htmlFrame(m.html) : `<div class="body">${m.text ? textBodyHTML(m.text, m.code) : '<span class="muted">This message has no text content.</span>'}</div>`}</div>`;
  }

  function prevCardHTML() {
    const others = S.saved.filter((x) => (!S.current || x.address !== S.current.address) && !isExpired(x)).slice(0, 4);
    const list = others.length
      ? `<ul class="prev-list">${others.map((x) => `<li><span class="a" title="${esc(x.address)}">${esc(x.address)}</span><button class="btn primary xs" data-restore="${esc(x.address)}">Restore</button></li>`).join("")}</ul>
         <a href="#previous" style="font-size:13px">View all saved inboxes</a>`
      : `<p class="muted" style="margin:0;font-size:14px">No previous inboxes on this device yet. Inboxes you create are kept here for ${RETENTION_DAYS} days.</p>`;
    return `<section class="card fade" id="prevCard"><div class="card-head" style="margin-bottom:14px"><h2>Previous inboxes</h2></div>${list}
      <div class="sep"></div>
      <form class="stack" id="unlockForm" novalidate><h3>Unlock old address</h3>
        <p class="dim" style="margin:-4px 0 2px;font-size:12.5px">Works on any device if you saved a restore password for that address.</p>
        <label class="field input">${I.mail}<span class="sr">Old address</span><input id="oldAddr" type="email" placeholder="Old address" autocomplete="username" required></label>
        <label class="field input">${I.lock}<span class="sr">Password</span><input id="oldPw" type="password" placeholder="Restore password" autocomplete="current-password" required></label>
        <button class="btn primary block" type="submit">${I.unlock}Unlock inbox</button>
      </form></section>`;
  }

  function renderInbox() { main.innerHTML = heroHTML() + `<div class="grid">${inboxCardHTML()}${prevCardHTML()}</div>`; }
  function refreshInboxCard() {
    const old = $("#inboxCard", main); if (!old) return;
    const tmp = document.createElement("div"); tmp.innerHTML = inboxCardHTML();
    const card = tmp.firstElementChild; card.classList.remove("fade");
    const hadFocus = document.activeElement && old.contains(document.activeElement) ? document.activeElement.id || document.activeElement.dataset.open : null;
    old.replaceWith(card);
    if (hadFocus) ($("#" + CSS.escape(hadFocus), card) || $(`[data-open="${CSS.escape(hadFocus)}"]`, card))?.focus();
  }
  function refreshStatus() { const s = $("#status"); if (s) s.innerHTML = statusHTML(); }

  /* ---------- Previous ---------- */
  function previousListHTML() {
    const q = view.q.trim().toLowerCase();
    const items = S.saved.filter((x) => x.address.includes(q)).sort((a, b) => (b.lastUsed || 0) - (a.lastUsed || 0));
    if (!items.length) return `<div class="empty">${ENVELOPE}<h3>${S.saved.length ? "No matches" : "Nothing saved yet"}</h3><p>${S.saved.length ? "Try a different search." : "Inboxes you create will be listed here."}</p></div>`;
    return `<ul class="table-list">${items.map((x) => {
      const exp = isExpired(x), cur = S.current && S.current.address === x.address;
      return `<li><div><div class="addr">${esc(x.address)}</div><div class="info">${cur ? '<span class="badge">Current</span>' : ""}${exp ? '<span class="badge" style="color:var(--err);border-color:rgba(239,125,110,.4)">Expired</span>' : `<span>${left(x.expiresAt - Date.now())} left</span>`}<span>Created ${fmtDate(x.createdAt)}</span><span>${x.hasPassword ? "Restore password set" : "No restore password"}</span></div></div>
        <button class="btn sm ${cur ? "ghost" : "primary"}" data-restore="${esc(x.address)}" ${exp || cur ? "disabled" : ""}>${I.reuse}${cur ? "Active" : "Restore"}</button>
        <button class="btn sm danger" data-del="${esc(x.address)}" aria-label="Permanently delete ${esc(x.address)}">${I.trash}Delete inbox</button></li>`;
    }).join("")}</ul>`;
  }
  function renderPrevious() {
    main.innerHTML = `<div class="page-title fade"><div class="eyebrow">History</div><h1>Previous inboxes</h1><p class="muted" style="margin:0">Manage your saved inboxes. Restore an inbox or permanently delete it and its stored messages.</p></div>
      <section class="card fade"><div class="card-head"><label class="field input search">${I.search}<span class="sr">Search</span><input id="q" type="search" placeholder="Search addresses" value="${esc(view.q)}"></label><span class="muted" style="font-size:13px">${S.saved.length} saved</span></div>
      <div id="prevList">${previousListHTML()}</div></section>`;
  }

  /* ---------- Security ---------- */
  function renderSecurity() {
    const c = live();
    const has = c && findSaved(c.address)?.hasPassword;
    main.innerHTML = `<div class="page-title fade"><div class="eyebrow">Security</div><h1>Protect &amp; reuse your inbox</h1><p class="muted" style="margin:0">Save a restore password so you can unlock this address again later — on any device.</p></div>
      <div class="cols-2">
      <section class="card fade"><h2 style="margin-bottom:6px">${has ? "Change restore password" : "Set restore password"}</h2>
        ${c ? `<p class="muted" style="margin:0 0 16px">For <b style="color:var(--gold-hi);word-break:break-all">${esc(c.address)}</b></p>
        <form class="stack" id="pwForm" novalidate>
          <label class="field input">${I.key}<span class="sr">New password</span><input id="pw1" type="password" minlength="8" placeholder="New password (min 8 characters)" autocomplete="new-password" required></label>
          <label class="field input">${I.key}<span class="sr">Confirm password</span><input id="pw2" type="password" placeholder="Confirm password" autocomplete="new-password" required></label>
          <button class="btn primary block" type="submit">${I.lock}${has ? "Update password" : "Save password"}</button>
        </form>` : `<p class="muted">Create an inbox first, then come back to set a password.</p><a class="btn primary" href="#inbox">${I.plus}Create inbox</a>`}
        <div class="note" style="margin-top:18px">${I.alert}<span>Your password is sent over HTTPS to the ask2mail server and is never stored in this browser. Anyone with the address and password can open the inbox, so use a unique password.</span></div>
      </section>
      <div class="stack" style="gap:18px">
        ${[[I.burn, "Auto-delete", `Every inbox and its messages are removed after ${RETENTION_DAYS} days.`], [I.nosign, "No sign-up", "No name, phone or personal email is ever asked for."], [I.lock, "Encrypted in transit", "All traffic between your browser and ask2mail uses HTTPS."]]
          .map(([ic, t, p]) => `<section class="card info-card fade" style="padding:20px"><div class="row" style="flex-wrap:nowrap;align-items:flex-start;gap:14px"><div class="ic" style="margin:0">${ic}</div><div><h3 style="margin-bottom:4px">${t}</h3><p>${p}</p></div></div></section>`).join("")}
      </div></div>`;
  }

  /* ---------- Settings ---------- */
  function renderSettings() {
    const doms = domainList();
    main.innerHTML = `<div class="page-title fade"><div class="eyebrow">Settings</div><h1>Preferences</h1><p class="muted" style="margin:0">Saved in this browser only.</p></div>
      <section class="card fade">
        <div class="setting"><div class="t"><b>Default domain</b><span>Used when you create a new inbox.</span></div>
          <label class="field input"><span class="sr">Default domain</span>${I.globe}<select id="sDom">${doms.map((d) => `<option value="${esc(d)}" ${d === S.settings.domain ? "selected" : ""}>${esc(d)}</option>`).join("")}</select></label></div>
        <div class="setting"><div class="t"><b>Auto-refresh interval</b><span>How often to check for new mail.</span></div>
          <label class="field input"><span class="sr">Interval</span>${I.refresh}<select id="sInt">${[5, 10, 15, 30, 60].map((n) => `<option value="${n}" ${n === +S.settings.interval ? "selected" : ""}>Every ${n} seconds</option>`).join("")}</select></label></div>
        <div class="setting"><div class="t"><b>Auto-refresh</b><span>Check for mail automatically while the page is open.</span></div>
          <label class="switch"><input type="checkbox" id="sAuto" ${S.settings.autoRefresh ? "checked" : ""}><span class="track"></span><span id="sAutoL">${S.settings.autoRefresh ? "On" : "Off"}</span></label></div>
        <div class="setting"><div class="t"><b>Retention</b><span>Inboxes and messages are deleted ${RETENTION_DAYS} days after creation.</span></div><span class="chip">${I.clock}${RETENTION_DAYS} days</span></div>
        <div class="setting"><div class="t"><b>Clear local data</b><span>Forgets the current inbox, saved addresses and settings in this browser. Inboxes with a restore password can still be unlocked.</span></div>
          <button class="btn danger" id="clearBtn">${I.trash}Clear local data</button></div>
      </section>`;
  }

  /* ---------- Founder ---------- */
  function renderFounder() {
    main.innerHTML = `<div class="page-title fade"><div class="eyebrow">About</div><h1>The person behind ask2mail</h1></div>
      <section class="card founder fade"><div class="portrait"><img id="founderImg" src="founder.jpg" alt="Trader Pasang" width="164" height="164"></div>
        <div>
          <div><h2>Trader Pasang</h2></div>
          <div style="margin-top:8px"><span class="muted">Forex Trader · Web Developer · Digital Creator</span></div>
          <p class="muted" style="margin:16px 0 10px">Trader Pasang is a Forex Trader and Web Developer from Darjeeling, India. He builds and manages multiple websites and digital projects, bringing together his interests in trading, coding and technology.</p>
          <p class="muted" style="margin:0 0 18px">He is the founder of LungtaBox, a project focused on making practical online tools simple and accessible.</p>
          <div class="row"><a class="btn primary" href="https://www.instagram.com/traderpasang/" target="_blank" rel="noopener noreferrer">Follow @traderpasang ↗</a><a class="btn" href="#security">${I.shield}Our privacy approach</a></div>
        </div></section>`;
    // CSP-safe fallback (no inline onerror): show a monogram if founder.jpg is missing
    const img = $("#founderImg");
    const fallback = () => { const d = document.createElement("div"); d.textContent = "P"; img.replaceWith(d); };
    img.addEventListener("error", fallback, { once: true });
    if (img.complete && !img.naturalWidth) fallback();
  }

  /* ================================================================
   * 6. ACTIONS
   * ================================================================ */
  function setBusy(b) { view.busy = b; refreshStatus(); $$("#newBtn").forEach((x) => (x.disabled = b)); }

  async function loadDomains() {
    try {
      const d = await api.listDomains();
      if (Array.isArray(d) && d.length) {
        S.domains = d.map(String);
        if (!S.domains.includes(S.settings.domain)) S.settings.domain = S.domains[0];
        save();
        const sel = $("#dom");
        if (sel && !sel.matches(":focus")) sel.innerHTML = S.domains.map((x) => `<option value="${esc(x)}" ${x === S.settings.domain ? "selected" : ""}>@${esc(x)}</option>`).join("");
        if (page() === "settings") renderSettings();
      }
      setConn(true);
    } catch { setConn(false); }
  }
  function setConn(ok) {
    const el = $("#conn"); if (!el) return;
    el.innerHTML = ok ? "Secure<br>connection" : "Server<br>offline";
    el.parentElement.classList.toggle("off", !ok);
  }

  async function createInbox() {
    const raw = ($("#uname")?.value || "").trim().toLowerCase();
    if (raw && !/^[a-z0-9._-]{1,32}$/.test(raw)) return toast("Username can use letters, numbers, dot, dash and underscore (max 32)", true);
    const domain = $("#dom")?.value || S.settings.domain;
    setBusy(true);
    try {
      const data = await api.createInbox(raw, domain);
      const box = normInbox(data);
      setCurrent(box);
      S.messages[box.id] = (data.messages || []).map(normMsg).sort((a, b) => b.at - a.at);
      save();
      view.busy = false; renderInbox(); toast("Inbox created");
      $("#copyAddr")?.focus();
      startPolling();
    } catch (e) {
      toast(e.status === 409 ? "That address is already taken — try another username" : e.message, true);
    } finally { setBusy(false); }
  }

  async function refresh(silent) {
    const c = live(); if (!c || pollBusy) return;
    pollBusy = true; view.loading = true;
    if (!silent && page() === "inbox" && !view.open) refreshInboxCard();
    const prev = S.messages[c.id] || [];
    try {
      const data = await api.getInbox(c.id);
      if (!S.current || S.current.id !== c.id) return; // switched inbox meanwhile
      const msgs = (data.messages || []).map(normMsg).sort((a, b) => b.at - a.at);
      if (data.expiresAt) { c.expiresAt = +data.expiresAt; const sv = findSaved(c.address); if (sv) sv.expiresAt = c.expiresAt; }
      const known = new Set(prev.map((m) => m.id));
      const fresh = msgs.filter((m) => !known.has(m.id)).length;
      const changed = fresh || msgs.length !== prev.length;
      S.messages[c.id] = msgs; save();
      view.error = ""; setConn(true);
      view.loading = false;
      // only re-render when something changed, and never under an open message
      if (page() === "inbox" && !view.open && (changed || !silent)) refreshInboxCard();
      if (fresh && prev.length + fresh === msgs.length && known.size) toast(`${fresh} new message${fresh > 1 ? "s" : ""}`);
      else if (fresh && !known.size) toast(`${fresh} message${fresh > 1 ? "s" : ""} received`);
      else if (!silent) toast("Inbox is up to date");
    } catch (e) {
      if (e.status === 404) {
        toast("This inbox has expired or was deleted", true);
        const sv = findSaved(c.address); if (sv) sv.expiresAt = Date.now() - 1;
        S.current = null; save(); stopPolling();
        if (page() === "inbox") renderInbox();
      } else {
        view.error = e.status === 0 ? "Offline — retrying" : "Server problem — retrying";
        if (!silent) toast(e.message, true);
        if (e.status === 0) setConn(false);
      }
    } finally {
      pollBusy = false; view.loading = false;
      if (page() === "inbox" && !view.open) { const b = $("#refBtn"); if (b) { b.disabled = !live(); b.innerHTML = I.refresh + "Refresh"; } }
      refreshStatus();
    }
  }

  async function restoreSaved(addr) {
    const box = findSaved(addr);
    if (!box) return toast("Address not found on this device", true);
    if (isExpired(box)) return toast("That inbox has expired", true);
    if (!box.id) return toast("This address needs its restore password — use Unlock old address", true);
    try {
      const data = await api.getInbox(box.id);
      const nb = normInbox(data);
      setCurrent({ ...nb, hasPassword: box.hasPassword });
      S.messages[nb.id] = (data.messages || []).map(normMsg).sort((a, b) => b.at - a.at); save();
      toast("Inbox restored"); go("inbox"); startPolling();
    } catch (e) {
      if (e.status === 404) { box.expiresAt = Date.now() - 1; save(); toast("That inbox has expired on the server", true); route(); }
      else toast(e.message, true);
    }
  }

  /* ---------- events (delegated — survive re-renders) ---------- */
  main.addEventListener("click", async (e) => {
    const t = e.target.closest("button,a"); if (!t || t.disabled) return;
    if (t.id === "newBtn") return createInbox();
    if (t.id === "reuseBtn") {
      const card = $("#prevCard");
      card?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
      ($("[data-restore]", card) || $("#oldAddr"))?.focus({ preventScroll: true });
      return;
    }
    if (t.id === "copyAddr") return copy(S.current.address, "Address copied");
    if (t.id === "refBtn") return refresh(false);
    if (t.id === "backBtn") { view.open = null; refreshInboxCard(); return; }
    if (t.dataset.tab) { view.tab = t.dataset.tab; return refreshInboxCard(); }
    if (t.dataset.fmt) { view.html = t.dataset.fmt === "html"; return refreshInboxCard(); }
    if (t.dataset.open) {
      const m = (S.messages[S.current?.id] || []).find((x) => x.id === t.dataset.open);
      if (!m) return;
      view.open = m.id; S.read[msgKey(m)] = true; save(); refreshInboxCard(); $("#backBtn")?.focus(); return;
    }
    if (t.dataset.copy) return copy(t.dataset.copy, t.dataset.label || "Copied");
    if (t.dataset.restore) { t.disabled = true; await restoreSaved(t.dataset.restore); t.disabled = false; return; }
    if (t.dataset.del) {
      const a = t.dataset.del, box = findSaved(a);
      if (!box || !box.id) return toast("Inbox ID not found. Restore the inbox before deleting it.", true);
      if (!(await confirmBox("Permanently delete this inbox?", `${a} and all messages stored in this ask2mail inbox will be permanently deleted from the server. This cannot be undone.`, "Delete inbox"))) return;
      t.disabled = true;
      try {
        try { await api.deleteInbox(box.id); }
        catch (err) {
          if (err.status !== 404) throw err; // expired/missing server inbox: clear its stale browser entry
        }
        S.saved = S.saved.filter((x) => x.address !== a);
        delete S.messages[box.id];
        if (S.current && S.current.address === a) { S.current = null; stopPolling(); }
        save(); renderPrevious(); toast("Inbox and messages deleted");
      } catch (err) {
        toast(err.message || "Could not delete inbox. Please try again.", true);
        t.disabled = false;
      }
      return;
    }
    if (t.id === "clearBtn") {
      if (!(await confirmBox("Clear all local data?", "This forgets your current inbox, saved addresses and settings in this browser.", "Clear everything"))) return;
      stopPolling(); localStorage.removeItem(KEY); S = defaults(); view.open = null; renderSettings(); toast("Local data cleared"); loadDomains();
    }
  });
  main.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.id === "uname") { e.preventDefault(); createInbox(); } });
  main.addEventListener("input", (e) => {
    if (e.target.id === "q") { view.q = e.target.value; $("#prevList").innerHTML = previousListHTML(); }
    if (e.target.id === "uname") e.target.value = e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, "");
  });
  main.addEventListener("change", (e) => {
    const t = e.target;
    if (t.id === "autoR" || t.id === "sAuto") {
      S.settings.autoRefresh = t.checked; save(); startPolling(); refreshStatus();
      const l = $("#sAutoL"); if (l) l.textContent = t.checked ? "On" : "Off";
      toast(`Auto-refresh ${t.checked ? "on" : "off"}`);
    }
    if (t.id === "dom") { S.settings.domain = t.value; save(); }
    if (t.id === "sDom") { S.settings.domain = t.value; save(); toast("Default domain saved"); }
    if (t.id === "sInt") { S.settings.interval = +t.value; save(); startPolling(); toast("Interval saved"); }
  });
  main.addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target, b = $("button[type=submit]", f);
    if (f.id === "unlockForm") {
      const addr = $("#oldAddr").value.trim().toLowerCase(), pw = $("#oldPw").value;
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addr)) return toast("Enter the full old address, e.g. name@ask2mail.com", true);
      if (!pw) return toast("Enter the restore password", true);
      b.disabled = true;
      try {
        const data = await api.restore(addr, pw);
        const nb = normInbox(data);
        setCurrent(nb);
        const sv = findSaved(nb.address); if (sv) sv.hasPassword = true;
        S.messages[nb.id] = (data.messages || []).map(normMsg).sort((a, b) => b.at - a.at); save();
        toast("Inbox unlocked"); go("inbox"); startPolling();
      } catch (err) { toast(err.message, true); }
      finally { b.disabled = false; }
    }
    if (f.id === "pwForm") {
      const p1 = $("#pw1").value, p2 = $("#pw2").value;
      if (p1.length < 8) return toast("Use at least 8 characters", true);
      if (p1 !== p2) return toast("Passwords don't match", true);
      const c = live(); if (!c) return toast("Your inbox has expired", true);
      b.disabled = true;
      try {
        await api.setPassword(c.id, p1);
        const sv = findSaved(c.address); if (sv) sv.hasPassword = true; save();
        renderSecurity(); toast("Restore password saved");
      } catch (err) {
        // The Worker currently crashes on this route (Cloudflare 1101), which strips CORS headers,
        // so the browser reports a network error. Distinguish that from being offline.
        let msg = err.message;
        if (err.status >= 500) msg = "The server couldn't save the password right now. Please try again later.";
        else if (err.status === 0) { try { await api.health(); msg = "The server couldn't save the password (server error). Please try again later."; } catch { /* truly offline */ } }
        toast(msg, true);
      } finally { const bb = $("#pwForm button[type=submit]"); if (bb) bb.disabled = false; }
    }
  });

  /* ---------- timers ---------- */
  function stopPolling() { clearInterval(pollT); pollT = null; }
  function startPolling() {
    stopPolling();
    if (!live() || !S.settings.autoRefresh) return;
    const iv = Math.max(5, +S.settings.interval || 10) * 1000;
    pollT = setInterval(() => { if (!document.hidden) refresh(true); }, iv);
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden && live() && S.settings.autoRefresh) refresh(true); });
  window.addEventListener("online", () => { setConn(true); refresh(true); });
  window.addEventListener("offline", () => setConn(false));
  function tick() {
    const c = S.current;
    if (!c) return;
    if (isExpired(c)) { S.current = null; save(); stopPolling(); if (page() === "inbox") renderInbox(); return toast("Your inbox expired", true); }
    const ms = c.expiresAt - Date.now();
    const cd = $("#cd"), rc = $("#ringCd"), arc = $("#ringArc"), rd = $("#ringDays");
    if (cd) cd.textContent = left(ms);
    if (rc) rc.textContent = left(ms);
    if (rd) { const d = Math.ceil(ms / DAY); rd.textContent = `${d} day${d === 1 ? "" : "s"}`; }
    if (arc) { const C = 2 * Math.PI * 80; arc.setAttribute("stroke-dashoffset", C * (1 - ms / (RETENTION_DAYS * DAY))); }
  }

  /* ================================================================
   * 7. ROUTER
   * ================================================================ */
  const PAGES = { inbox: renderInbox, previous: renderPrevious, security: renderSecurity, settings: renderSettings, founder: renderFounder, vip: renderVip, admin: renderAdmin };
  const TITLES = { inbox: "Inbox", previous: "Previous inboxes", security: "Security", settings: "Settings", founder: "Founder" };
  const page = () => { const h = location.hash.slice(1); return PAGES[h] ? h : "inbox"; };
  function go(p) { if (location.hash.slice(1) === p) route(); else location.hash = p; }
  function route() {
    const p = page();
    $$("nav button").forEach((b) => { const on = b.dataset.page === p; b.classList.toggle("active", on); on ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"); });
    if (p !== "inbox") view.open = null;
    PAGES[p]();
    document.title = `${TITLES[p]} · ask2mail`;
    closeMenu();
  }
  const nav = $("#nav"), menuBtn = $("#menuBtn");
  function closeMenu() { nav.classList.remove("open"); menuBtn.setAttribute("aria-expanded", "false"); menuBtn.setAttribute("aria-label", "Open menu"); }
  menuBtn.addEventListener("click", () => { const o = nav.classList.toggle("open"); menuBtn.setAttribute("aria-expanded", String(o)); menuBtn.setAttribute("aria-label", o ? "Close menu" : "Open menu"); });
  nav.addEventListener("click", (e) => { const b = e.target.closest("button[data-page]"); if (!b) return; go(b.dataset.page); $("#main").focus({ preventScroll: true }); window.scrollTo(0, 0); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeMenu(); });
  window.addEventListener("hashchange", route);

  /* ================================================================
   * BOOT
   * ================================================================ */
  $("#year").textContent = new Date().getFullYear();
  if (S.current && isExpired(S.current)) S.current = null;
  S.saved = S.saved.filter((x) => Date.now() - x.expiresAt < 30 * DAY);
  save();
  route();
  loadDomains();
  if (live()) { refresh(true); startPolling(); }
  setInterval(tick, 1000);
})();
