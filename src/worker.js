const uuid=()=>crypto.randomUUID(),now=()=>Date.now();
function clean(s){return String(s||"").trim().toLowerCase().replace(/[^a-z0-9._-]/g,"").slice(0,32)}
function hex(b){return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("")}
async function hash(pass,saltHex){const salt=Uint8Array.from(saltHex.match(/.{2}/g),x=>parseInt(x,16));const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(pass),"PBKDF2",false,["deriveBits"]);return hex(await crypto.subtle.deriveBits({name:"PBKDF2",salt,iterations:180000,hash:"SHA-256"},key,256))}
async function pw(pass){const salt=hex(crypto.getRandomValues(new Uint8Array(16)));return {salt,hash:await hash(pass,salt)}}
async function fetchInbox(env,id){return env.DB.prepare("SELECT * FROM inboxes WHERE id=? AND expires_at>?").bind(id,now()).first()}
async function msgs(env,id){let r;try{r=await env.DB.prepare("SELECT id,sender,subject,body,html,received_at FROM messages WHERE inbox_id=? ORDER BY received_at DESC").bind(id).all()}catch{r=await env.DB.prepare("SELECT id,sender,subject,body,received_at FROM messages WHERE inbox_id=? ORDER BY received_at DESC").bind(id).all()}return r.results||[]}
async function inboxData(env,b){return {id:b.id,address:b.address,createdAt:b.created_at,expiresAt:b.expires_at,messages:await msgs(env,b.id)}}

// ---------- MIME parsing helpers ----------
function qpToBytes(input) {
  const s = input.replace(/=\r?\n/g, "");
  const out = [];
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (s[i] === "=" && /^[0-9a-f]{2}$/i.test(s.slice(i + 1, i + 3))) { out.push(parseInt(s.slice(i + 1, i + 3), 16)); i += 2; }
    else if (c < 128) out.push(c);
    else out.push(...new TextEncoder().encode(s[i]));
  }
  return new Uint8Array(out);
}
function b64ToBytes(input) {
  try { const bin = atob(input.replace(/[^A-Za-z0-9+/=]/g, "")); return Uint8Array.from(bin, c => c.charCodeAt(0)); }
  catch { return new Uint8Array(); }
}
function bytesToString(bytes, charset) {
  const cs = (charset || "utf-8").trim().toLowerCase();
  try { return new TextDecoder(cs, { fatal: false }).decode(bytes); }
  catch { return new TextDecoder("utf-8", { fatal: false }).decode(bytes); }
}
function decodeBody(body, transfer, charset) {
  if (transfer === "base64") return bytesToString(b64ToBytes(body), charset);
  if (transfer === "quoted-printable") return bytesToString(qpToBytes(body), charset);
  return body;
}
function decodeQuotedPrintable(input) { return bytesToString(qpToBytes(input), "utf-8"); }
function splitMime(raw) {
  const normalized = raw.replace(/\r\n/g, "\n");
  const idx = normalized.indexOf("\n\n");
  if (idx < 0) return { headers: {}, body: normalized };
  const headerText = normalized.slice(0, idx);
  const body = normalized.slice(idx + 2);
  const unfolded = headerText.replace(/\n[ \t]+/g, " ");
  const headers = {};
  for (const line of unfolded.split("\n")) {
    const p = line.indexOf(":");
    if (p > 0) headers[line.slice(0, p).trim().toLowerCase()] = line.slice(p + 1).trim();
  }
  return { headers, body };
}
// Returns { text, html }: text = text/plain parts (or text derived from the HTML when there is none).
function parseMime(raw) {
  const r = parseEntity(raw, 0);
  return { text: r.plain || htmlToText(r.html), html: r.html };
}
function parseEntity(raw, depth) {
  const empty = { plain: "", html: "" };
  if (depth > 6) return empty;
  const { headers, body } = splitMime(raw);
  const type = headers["content-type"] || "text/plain";
  const transfer = (headers["content-transfer-encoding"] || "").toLowerCase().trim();
  const charset = type.match(/charset=\s*"?([^";\s]+)"?/i)?.[1];
  if (/^\s*attachment/i.test(headers["content-disposition"] || "")) return empty;
  const boundary = type.match(/boundary=\s*"?([^";]+)"?/i)?.[1];
  if (/^\s*multipart\//i.test(type) && boundary) {
    let plain = "", html = "";
    const chunks = body.split("--" + boundary).slice(1);
    for (const chunk of chunks) {
      if (chunk.startsWith("--")) break; // closing delimiter
      const r = parseEntity(chunk.replace(/^[ \t]*\n/, "").replace(/\n$/, ""), depth + 1);
      if (r.plain) plain += (plain ? "\n" : "") + r.plain;
      if (r.html) html += (html ? "\n" : "") + r.html;
    }
    return { plain, html };
  }
  if (/^\s*text\/html/i.test(type)) {
    return { plain: "", html: decodeBody(body, transfer, charset).trim() };
  }
  if (/^\s*text\/plain/i.test(type)) return { plain: decodeBody(body, transfer, charset).trim(), html: "" };
  return empty;
}
function decodeEntities(s) {
  const named = { nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", ndash: "–", mdash: "—", hellip: "…", copy: "©", reg: "®", zwnj: "", zwj: "" };
  return s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e) => {
    if (e[0] === "#") {
      const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      try { return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ""; } catch { return ""; }
    }
    const v = named[e.toLowerCase()];
    return v === undefined ? m : v;
  });
}
function htmlToText(html) {
  let t = html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(head|style|script|title|noscript)\b[\s\S]*?<\/\1\s*>/gi, "")
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\/\s*(p|div|li|tr|h[1-6]|table|ul|ol|blockquote)\s*>/gi, "\n")
    .replace(/<\s*(p|div|h[1-6]|li)\b[^>]*>/gi, "\n")
    .replace(/<\/\s*t[dh]\s*>/gi, " ")
    .replace(/<[^>]*>/g, "");
  t = decodeEntities(t)
    .replace(/[\u200b-\u200f\u2060\ufeff\u00ad\u034f]/g, "")
    .replace(/[ \t\f\v]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n");
  return t.trim();
}
// Defence in depth only: the frontend also shows HTML in a sandboxed iframe with a strict CSP.
function cleanHtml(html) {
  return html
    .replace(/<(script|iframe|object|embed|applet|noscript)\b[\s\S]*?<\/\1\s*>/gi, "") // paired tags with content
    .replace(/<\/?(script|iframe|object|embed|applet|base|noscript)\b[^>]*>/gi, "")       // any leftover/void tags
    .replace(/<meta\b[^>]*http-equiv[^>]*>/gi, "")                                          // blocks meta refresh redirects
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|src)\s*=\s*(["']?)\s*javascript:[^"'>\s]*\2/gi, "$1=$2#$2");
}
function decodeMimeHeader(value) {
  value = String(value || "").replace(/(\?=)\s+(=\?)/g, "$1$2");
  return value.replace(/=\?([^?]+)\?([bq])\?([^?]*)\?=/gi, (_m, charset, enc, data) => {
    try {
      const bytes = enc.toLowerCase() === "b" ? b64ToBytes(data) : qpToBytes(data.replace(/_/g, " "));
      return bytesToString(bytes, charset.replace(/\*.*$/, ""));
    } catch { return data; }
  });
}

// ---------- VIP / Admin / Domain helpers ----------
const FREE_DOMAINS = ["ask2mail.com", "snowimail.com", "eatdrink.rest", "brandly.sbs"];

function getCors(req) {
  const origin = req.headers.get("Origin") || "*";
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Methods": "GET,POST,DELETE,OPTIONS,PUT",
    "Access-Control-Allow-Headers": "Content-Type,Authorization,Cookie",
    "Access-Control-Max-Age": "86400"
  };
}
const json = (req, data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { ...getCors(req), "Content-Type": "application/json" }
});

async function getSession(env, req) {
  const cookie = req.headers.get("Cookie") || "";
  const m = cookie.match(/ask2mail_session=([^;]+)/);
  const token = m ? m[1] : (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const hash = await hashToken(token);
  const sess = await env.DB.prepare(
    "SELECT * FROM sessions WHERE token_hash=? AND expires_at>?"
  ).bind(hash, now()).first();
  if (!sess) return null;
  return sess;
}

async function hashToken(token) {
  const data = new TextEncoder().encode(token);
  const buf = await crypto.subtle.digest("SHA-256", data);
  return hex(buf);
}

async function createSession(env, subjectId, subjectType, hours = 24 * 7) {
  const token = crypto.randomUUID() + "." + crypto.randomUUID();
  const hash = await hashToken(token);
  const id = uuid();
  const exp = now() + hours * 3600000;
  await env.DB.prepare(
    "INSERT INTO sessions(id, subject_id, subject_type, token_hash, expires_at, created_at) VALUES(?,?,?,?,?,?)"
  ).bind(id, subjectId, subjectType, hash, exp, now()).run();
  return { token, expiresAt: exp };
}

function sessionCookie(token, exp) {
  const maxAge = Math.floor((exp - now()) / 1000);
  return `ask2mail_session=${token}; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=${maxAge}`;
}

async function requireAuth(env, req, type) {
  const sess = await getSession(env, req);
  if (!sess || sess.subject_type !== type) return null;
  return sess;
}

async function getActiveSubscription(env, userId) {
  return env.DB.prepare(
    "SELECT s.*, p.name as package_name, p.vip_domain_limit, p.custom_domain_limit, p.price_cents FROM subscriptions s JOIN packages p ON p.id=s.package_id WHERE s.user_id=? AND s.status='active' AND s.expiry_at>? ORDER BY s.expiry_at DESC LIMIT 1"
  ).bind(userId, now()).first();
}

async function logAudit(env, adminId, action, details) {
  await env.DB.prepare(
    "INSERT INTO audit_logs(id, admin_id, action, details, created_at) VALUES(?,?,?,?,?)"
  ).bind(uuid(), adminId || null, action, details || null, now()).run();
}

async function getFreeDomains(env) {
  const r = await env.DB.prepare("SELECT name FROM domains WHERE is_free=1 AND status='active'").all();
  return (r.results || []).map(d => d.name);
}

async function userCanUseDomain(env, userId, domainName) {
  if (FREE_DOMAINS.includes(domainName)) return true;
  const sub = await getActiveSubscription(env, userId);
  if (!sub) return false;
  const d = await env.DB.prepare(
    "SELECT d.id FROM domains d JOIN user_domains ud ON ud.domain_id=d.id WHERE d.name=? AND ud.user_id=? AND d.status='active'"
  ).bind(domainName, userId).first();
  return !!d;
}
export default {async email(message, env, ctx) {
 try {
  const recipient = String(message.to || "").trim().toLowerCase();
  const inbox = await env.DB.prepare("SELECT id FROM inboxes WHERE address=? AND expires_at>?").bind(recipient, now()).first();
  if (!inbox) { message.setReject("This temporary inbox does not exist or has expired."); return; }
  const raw = await new Response(message.raw).text();
  const parsed = splitMime(raw);
  const subject = decodeMimeHeader(message.headers?.get("subject") || parsed.headers.subject || "(No subject)") || "(No subject)";
  const sender = String(message.from || parsed.headers.from || "Unknown");
  const { text, html } = parseMime(raw);
  const body = (text || "").slice(0, 100000);
  let safeHtml = html ? cleanHtml(html) : "";
  if (safeHtml.length > 600000) safeHtml = ""; // too big for a D1 row; the text version is still shown
  const args = [uuid(), inbox.id, sender.slice(0, 500), subject.slice(0, 998), body || "(This email has no readable text body.)", now()];
  try {
    await env.DB.prepare("INSERT INTO messages(id,inbox_id,sender,subject,body,html,received_at) VALUES(?,?,?,?,?,?,?)")
      .bind(args[0], args[1], args[2], args[3], args[4], safeHtml, args[5]).run();
  } catch (e) {
    // html column not migrated yet: still store the text so mail is never lost
    await env.DB.prepare("INSERT INTO messages(id,inbox_id,sender,subject,body,received_at) VALUES(?,?,?,?,?,?)").bind(...args).run();
  }
 } catch (err) {
  console.error("Incoming email processing failed:", err?.stack || err);
  throw err;
 }
}, async fetch(req, env) {
  const corsH = getCors(req);
  if (req.method === "OPTIONS") return new Response(null, { headers: corsH });

  const url = new URL(req.url);
  const path = url.pathname;

  // ---------- Public free endpoints (preserve existing) ----------
  if (path === "/api/domains" && req.method === "GET") {
    const free = await getFreeDomains(env);
    const sess = await getSession(env, req);
    if (sess && sess.subject_type === "vip") {
      const assigned = await env.DB.prepare(
        "SELECT d.name FROM domains d JOIN user_domains ud ON ud.domain_id=d.id WHERE ud.user_id=? AND d.status='active' AND d.is_free=0"
      ).bind(sess.subject_id).all();
      const vipNames = (assigned.results || []).map(d => d.name);
      return json(req, [...new Set([...free, ...vipNames])]);
    }
    return json(req, free.length ? free : FREE_DOMAINS);
  }

  if (path === "/api/health") {
    const free = await getFreeDomains(env);
    return json(req, { status: "ok", domains: free, mail: "html-v3", vip: true });
  }

  if (path === "/api/inboxes" && req.method === "POST") {
    let body = {}; try { body = await req.json(); } catch {}
    const free = await getFreeDomains(env);
    let domain = free.includes(body.domain) ? body.domain : free[0] || FREE_DOMAINS[0];
    const sess = await getSession(env, req);
    if (sess && sess.subject_type === "vip" && body.domain && !free.includes(body.domain)) {
      if (await userCanUseDomain(env, sess.subject_id, body.domain)) domain = body.domain;
      else return json(req, { error: "Domain not assigned to your VIP account or subscription expired." }, 403);
    }
    const username = clean(body.username) || "user" + Math.floor(1000 + Math.random() * 9000);
    const address = username + "@" + domain;
    const exists = await env.DB.prepare("SELECT id FROM inboxes WHERE address=? AND expires_at>?").bind(address, now()).first();
    if (exists) return json(req, { error: "Address already in use. Try another username." }, 409);
    const id = uuid(), created = now(), exp = created + 7 * 86400000;
    await env.DB.prepare("INSERT INTO inboxes(id,address,domain,created_at,expires_at) VALUES(?,?,?,?,?)").bind(id, address, domain, created, exp).run();
    return json(req, { id, address, createdAt: created, expiresAt: exp, messages: [] });
  }

  if (path.startsWith("/api/inboxes/") && req.method === "GET") {
    const id = path.split("/").pop();
    const b = await fetchInbox(env, id);
    if (!b) return json(req, { error: "Inbox not found or expired" }, 404);
    return json(req, await inboxData(env, b));
  }

  if (path.startsWith("/api/inboxes/") && req.method === "DELETE") {
    const parts = path.split("/").filter(Boolean);
    if (parts.length !== 3 || parts[0] !== "api" || parts[1] !== "inboxes") return json(req, { error: "Not found" }, 404);
    const id = parts[2];
    const b = await fetchInbox(env, id);
    if (!b) return json(req, { error: "Inbox not found or expired" }, 404);
    await env.DB.prepare("DELETE FROM messages WHERE inbox_id=?").bind(id).run();
    await env.DB.prepare("DELETE FROM inboxes WHERE id=?").bind(id).run();
    return json(req, { ok: true, deleted: true });
  }

  if (path === "/api/inboxes/password" && req.method === "POST") {
    let body = {}; try { body = await req.json(); } catch {}
    const id = String(body.id || ""), pass = String(body.password || "");
    if (pass.length < 8) return json(req, { error: "Use at least 8 characters for the inbox password." }, 400);
    const b = await fetchInbox(env, id);
    if (!b) return json(req, { error: "Inbox not found" }, 404);
    const p = await pw(pass);
    await env.DB.prepare("UPDATE inboxes SET password_salt=?,password_hash=? WHERE id=?").bind(p.salt, p.hash, id).run();
    return json(req, { ok: true });
  }

  if (path === "/api/restore" && req.method === "POST") {
    let body = {}; try { body = await req.json(); } catch {}
    const address = String(body.address || "").trim().toLowerCase(), pass = String(body.password || "");
    const b = await env.DB.prepare("SELECT * FROM inboxes WHERE address=? AND expires_at>?").bind(address, now()).first();
    if (!b) return json(req, { error: "Inbox not found or expired" }, 404);
    if (!b.password_salt || !b.password_hash) return json(req, { error: "No restoration password was saved for this inbox" }, 400);
    if (await hash(pass, b.password_salt) !== b.password_hash) return json(req, { error: "Incorrect password" }, 401);
    return json(req, await inboxData(env, b));
  }

  if (path === "/api/inbound" && req.method === "POST") {
    if (!env.INBOUND_SECRET || req.headers.get("Authorization") !== "Bearer " + env.INBOUND_SECRET) return json(req, { error: "Unauthorized" }, 401);
    let body = {}; try { body = await req.json(); } catch {}
    const to = String(body.to || "").trim().toLowerCase();
    const b = await env.DB.prepare("SELECT id FROM inboxes WHERE address=? AND expires_at>?").bind(to, now()).first();
    if (!b) return json(req, { error: "Recipient inbox not found" }, 404);
    await env.DB.prepare("INSERT INTO messages(id,inbox_id,sender,subject,body,html,received_at) VALUES(?,?,?,?,?,?,?)").bind(
      uuid(), b.id, String(body.from || "Unknown"), String(body.subject || "(No subject)"),
      String(body.text || body.body || (body.html ? htmlToText(String(body.html)) : "")),
      body.html ? cleanHtml(String(body.html)).slice(0, 600000) : "", now()
    ).run();
    return json(req, { ok: true });
  }

  if (path === "/api/cleanup" && req.method === "POST") {
    if (!env.INBOUND_SECRET || req.headers.get("Authorization") !== "Bearer " + env.INBOUND_SECRET) return json(req, { error: "Unauthorized" }, 401);
    await env.DB.prepare("DELETE FROM inboxes WHERE expires_at<=?").bind(now()).run();
    return json(req, { ok: true });
  }

  // ---------- Auth ----------
  if (path === "/api/auth/login" && req.method === "POST") {
    let body = {}; try { body = await req.json(); } catch {}
    const username = String(body.username || "").trim().toLowerCase();
    const password = String(body.password || "");
    if (!username || !password) return json(req, { error: "Username and password required" }, 400);
    const user = await env.DB.prepare("SELECT * FROM vip_users WHERE username=?").bind(username).first();
    if (!user || user.status !== "active") return json(req, { error: "Invalid credentials or account suspended" }, 401);
    if (await hash(password, user.password_salt) !== user.password_hash) return json(req, { error: "Invalid credentials" }, 401);
    const sub = await getActiveSubscription(env, user.id);
    if (!sub) return json(req, { error: "No active subscription. Contact admin to renew." }, 403);
    const { token, expiresAt } = await createSession(env, user.id, "vip");
    const res = json(req, { ok: true, user: { id: user.id, username: user.username }, subscription: sub, token });
    res.headers.set("Set-Cookie", sessionCookie(token, expiresAt));
    return res;
  }

  if (path === "/api/auth/logout" && req.method === "POST") {
    const sess = await getSession(env, req);
    if (sess) await env.DB.prepare("DELETE FROM sessions WHERE id=?").bind(sess.id).run();
    const res = json(req, { ok: true });
    res.headers.set("Set-Cookie", "ask2mail_session=; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=0");
    return res;
  }

  if (path === "/api/auth/me" && req.method === "GET") {
    const sess = await requireAuth(env, req, "vip");
    if (!sess) return json(req, { error: "Not authenticated" }, 401);
    const user = await env.DB.prepare("SELECT id,username,status FROM vip_users WHERE id=?").bind(sess.subject_id).first();
    const sub = await getActiveSubscription(env, sess.subject_id);
    const domains = await env.DB.prepare(
      "SELECT d.name, d.status FROM domains d JOIN user_domains ud ON ud.domain_id=d.id WHERE ud.user_id=?"
    ).bind(sess.subject_id).all();
    return json(req, { user, subscription: sub, assignedDomains: domains.results || [] });
  }

  // ---------- Admin auth ----------
  if (path === "/api/admin/login" && req.method === "POST") {
    let body = {}; try { body = await req.json(); } catch {}
    const username = String(body.username || "").trim().toLowerCase();
    const password = String(body.password || "");
    const admin = await env.DB.prepare("SELECT * FROM admins WHERE username=?").bind(username).first();
    if (!admin || await hash(password, admin.password_salt) !== admin.password_hash) return json(req, { error: "Invalid credentials" }, 401);
    const { token, expiresAt } = await createSession(env, admin.id, "admin", 24);
    const res = json(req, { ok: true, admin: { id: admin.id, username: admin.username }, token });
    res.headers.set("Set-Cookie", sessionCookie(token, expiresAt));
    return res;
  }

  if (path === "/api/admin/setup" && req.method === "POST") {
    const count = await env.DB.prepare("SELECT COUNT(*) as c FROM admins").first();
    if (count && count.c > 0) return json(req, { error: "Admin already exists. Setup disabled." }, 403);
    let body = {}; try { body = await req.json(); } catch {}
    const username = String(body.username || "admin").trim().toLowerCase();
    const password = String(body.password || "");
    if (password.length < 8) return json(req, { error: "Password must be at least 8 characters" }, 400);
    const p = await pw(password);
    const id = uuid();
    await env.DB.prepare("INSERT INTO admins(id,username,password_salt,password_hash,created_at) VALUES(?,?,?,?,?)").bind(id, username, p.salt, p.hash, now()).run();
    await logAudit(env, id, "setup", "First admin created");
    return json(req, { ok: true, message: "Admin created. You can now login." });
  }

  // ---------- Admin protected endpoints ----------
  const adminSess = await requireAuth(env, req, "admin");
  if (path.startsWith("/api/admin/") && !adminSess && path !== "/api/admin/login" && path !== "/api/admin/setup") {
    return json(req, { error: "Unauthorized" }, 401);
  }

  if (path === "/api/admin/overview" && req.method === "GET") {
    const totalUsers = (await env.DB.prepare("SELECT COUNT(*) as c FROM vip_users").first()).c || 0;
    const activeVip = (await env.DB.prepare("SELECT COUNT(DISTINCT user_id) as c FROM subscriptions WHERE status='active' AND expiry_at>?").bind(now()).first()).c || 0;
    const expired = (await env.DB.prepare("SELECT COUNT(*) as c FROM subscriptions WHERE expiry_at<=? OR status!='active'").bind(now()).first()).c || 0;
    const totalDomains = (await env.DB.prepare("SELECT COUNT(*) as c FROM domains").first()).c || 0;
    const activeVipDomains = (await env.DB.prepare("SELECT COUNT(*) as c FROM domains WHERE is_free=0 AND status='active'").first()).c || 0;
    return json(req, { totalUsers, freeUsers: 0, vipUsers: totalUsers, activeSubscriptions: activeVip, expiredSubscriptions: expired, totalDomains, activeVipDomains });
  }

  if (path === "/api/admin/users" && req.method === "GET") {
    const users = await env.DB.prepare(
      "SELECT u.*, s.package_id, s.expiry_at, s.status as sub_status, p.name as package_name FROM vip_users u LEFT JOIN subscriptions s ON s.user_id=u.id AND s.expiry_at=(SELECT MAX(expiry_at) FROM subscriptions WHERE user_id=u.id) LEFT JOIN packages p ON p.id=s.package_id ORDER BY u.created_at DESC"
    ).all();
    return json(req, users.results || []);
  }

  if (path === "/api/admin/users" && req.method === "POST") {
    let body = {}; try { body = await req.json(); } catch {}
    const username = String(body.username || "").trim().toLowerCase();
    const password = String(body.password || "");
    const packageId = String(body.packageId || "");
    const expiry = Number(body.expiryAt) || (now() + 30 * 86400000);
    const domainIds = Array.isArray(body.domainIds) ? body.domainIds : [];
    if (!username || password.length < 6) return json(req, { error: "Invalid username or password" }, 400);
    const exists = await env.DB.prepare("SELECT id FROM vip_users WHERE username=?").bind(username).first();
    if (exists) return json(req, { error: "Username taken" }, 409);
    const pkg = await env.DB.prepare("SELECT * FROM packages WHERE id=?").bind(packageId).first();
    if (!pkg) return json(req, { error: "Package not found" }, 400);
    const p = await pw(password);
    const userId = uuid();
    await env.DB.prepare("INSERT INTO vip_users(id,username,password_salt,password_hash,status,created_at) VALUES(?,?,?,?,?,?)").bind(userId, username, p.salt, p.hash, "active", now()).run();
    const subId = uuid();
    await env.DB.prepare("INSERT INTO subscriptions(id,user_id,package_id,start_at,expiry_at,status,created_at) VALUES(?,?,?,?,?,?,?)").bind(subId, userId, packageId, now(), expiry, "active", now()).run();
    for (const did of domainIds) {
      const eligible = await env.DB.prepare("SELECT 1 FROM package_domains WHERE package_id=? AND domain_id=?").bind(packageId, did).first();
      if (eligible) await env.DB.prepare("INSERT OR IGNORE INTO user_domains(user_id,domain_id) VALUES(?,?)").bind(userId, did).run();
    }
    await logAudit(env, adminSess.subject_id, "create_user", username);
    return json(req, { ok: true, userId });
  }

  if (path.startsWith("/api/admin/users/") && req.method === "PUT") {
    const id = path.split("/").pop();
    let body = {}; try { body = await req.json(); } catch {}
    if (body.password) {
      const p = await pw(String(body.password));
      await env.DB.prepare("UPDATE vip_users SET password_salt=?,password_hash=? WHERE id=?").bind(p.salt, p.hash, id).run();
    }
    if (body.username) await env.DB.prepare("UPDATE vip_users SET username=? WHERE id=?").bind(String(body.username).toLowerCase(), id).run();
    if (body.status) await env.DB.prepare("UPDATE vip_users SET status=? WHERE id=?").bind(body.status, id).run();
    if (body.expiryAt || body.packageId) {
      const sub = await env.DB.prepare("SELECT id FROM subscriptions WHERE user_id=? ORDER BY expiry_at DESC LIMIT 1").bind(id).first();
      if (sub) {
        if (body.expiryAt) await env.DB.prepare("UPDATE subscriptions SET expiry_at=?,status='active' WHERE id=?").bind(Number(body.expiryAt), sub.id).run();
        if (body.packageId) await env.DB.prepare("UPDATE subscriptions SET package_id=? WHERE id=?").bind(body.packageId, sub.id).run();
      }
    }
    if (Array.isArray(body.domainIds)) {
      await env.DB.prepare("DELETE FROM user_domains WHERE user_id=?").bind(id).run();
      for (const did of body.domainIds) await env.DB.prepare("INSERT OR IGNORE INTO user_domains(user_id,domain_id) VALUES(?,?)").bind(id, did).run();
    }
    await logAudit(env, adminSess.subject_id, "update_user", id);
    return json(req, { ok: true });
  }

  if (path.startsWith("/api/admin/users/") && req.method === "DELETE") {
    const id = path.split("/").pop();
    await env.DB.prepare("DELETE FROM vip_users WHERE id=?").bind(id).run();
    await logAudit(env, adminSess.subject_id, "delete_user", id);
    return json(req, { ok: true });
  }

  // Packages
  if (path === "/api/admin/packages" && req.method === "GET") {
    const pkgs = await env.DB.prepare("SELECT * FROM packages ORDER BY price_cents").all();
    return json(req, pkgs.results || []);
  }
  if (path === "/api/admin/packages" && req.method === "POST") {
    let body = {}; try { body = await req.json(); } catch {}
    const id = uuid();
    await env.DB.prepare("INSERT INTO packages(id,name,price_cents,vip_domain_limit,custom_domain_limit,description,status,created_at) VALUES(?,?,?,?,?,?,?,?)").bind(
      id, body.name || "New Package", Number(body.price_cents) || 0, Number(body.vip_domain_limit) || 3, Number(body.custom_domain_limit) || 10, body.description || "", body.status || "active", now()
    ).run();
    await logAudit(env, adminSess.subject_id, "create_package", id);
    return json(req, { ok: true, id });
  }
  if (path.startsWith("/api/admin/packages/") && req.method === "PUT") {
    const id = path.split("/").pop();
    let body = {}; try { body = await req.json(); } catch {}
    await env.DB.prepare("UPDATE packages SET name=?,price_cents=?,vip_domain_limit=?,custom_domain_limit=?,description=?,status=? WHERE id=?").bind(
      body.name, Number(body.price_cents), Number(body.vip_domain_limit), Number(body.custom_domain_limit), body.description, body.status, id
    ).run();
    await logAudit(env, adminSess.subject_id, "update_package", id);
    return json(req, { ok: true });
  }

  // Domains
  if (path === "/api/admin/domains" && req.method === "GET") {
    const doms = await env.DB.prepare("SELECT * FROM domains ORDER BY is_free DESC, name").all();
    return json(req, doms.results || []);
  }
  if (path === "/api/admin/domains" && req.method === "POST") {
    let body = {}; try { body = await req.json(); } catch {}
    const name = String(body.name || "").trim().toLowerCase();
    if (!name || !name.includes(".")) return json(req, { error: "Invalid domain" }, 400);
    const exists = await env.DB.prepare("SELECT id FROM domains WHERE name=?").bind(name).first();
    if (exists) return json(req, { error: "Domain exists" }, 409);
    const id = uuid();
    await env.DB.prepare("INSERT INTO domains(id,name,is_free,status,dns_verified,email_ready,notes,created_at) VALUES(?,?,0,'pending',0,0,?,?)").bind(id, name, body.notes || null, now()).run();
    await logAudit(env, adminSess.subject_id, "add_domain", name);
    return json(req, { ok: true, id, dnsInstructions: "Add MX records pointing to Cloudflare Email Routing, or configure catch-all to this Worker. Verify via dashboard." });
  }
  if (path.startsWith("/api/admin/domains/") && req.method === "PUT") {
    const id = path.split("/").pop();
    let body = {}; try { body = await req.json(); } catch {}
    await env.DB.prepare("UPDATE domains SET status=?,dns_verified=?,email_ready=?,notes=? WHERE id=?").bind(
      body.status || "pending", body.dns_verified ? 1 : 0, body.email_ready ? 1 : 0, body.notes || null, id
    ).run();
    if (Array.isArray(body.packageIds)) {
      await env.DB.prepare("DELETE FROM package_domains WHERE domain_id=?").bind(id).run();
      for (const pid of body.packageIds) await env.DB.prepare("INSERT OR IGNORE INTO package_domains(package_id,domain_id) VALUES(?,?)").bind(pid, id).run();
    }
    await logAudit(env, adminSess.subject_id, "update_domain", id);
    return json(req, { ok: true });
  }
  if (path.startsWith("/api/admin/domains/") && req.method === "DELETE") {
    const id = path.split("/").pop();
    const d = await env.DB.prepare("SELECT is_free FROM domains WHERE id=?").bind(id).first();
    if (d && d.is_free) return json(req, { error: "Cannot delete free domains" }, 400);
    await env.DB.prepare("DELETE FROM domains WHERE id=?").bind(id).run();
    await logAudit(env, adminSess.subject_id, "delete_domain", id);
    return json(req, { ok: true });
  }

  // ---------- VIP custom domains ----------
  if (path === "/api/vip/custom-domains" && req.method === "GET") {
    const sess = await requireAuth(env, req, "vip");
    if (!sess) return json(req, { error: "Unauthorized" }, 401);
    const list = await env.DB.prepare("SELECT * FROM custom_domains WHERE user_id=? ORDER BY created_at DESC").bind(sess.subject_id).all();
    return json(req, list.results || []);
  }
  if (path === "/api/vip/custom-domains" && req.method === "POST") {
    const sess = await requireAuth(env, req, "vip");
    if (!sess) return json(req, { error: "Unauthorized" }, 401);
    const sub = await getActiveSubscription(env, sess.subject_id);
    if (!sub) return json(req, { error: "No active subscription" }, 403);
    const count = (await env.DB.prepare("SELECT COUNT(*) as c FROM custom_domains WHERE user_id=?").bind(sess.subject_id).first()).c || 0;
    if (count >= sub.custom_domain_limit) return json(req, { error: `Custom domain limit reached (${sub.custom_domain_limit})` }, 400);
    let body = {}; try { body = await req.json(); } catch {}
    const domainName = String(body.domain || "").trim().toLowerCase();
    if (!domainName.includes(".")) return json(req, { error: "Invalid domain" }, 400);
    const id = uuid();
    const token = "ask2mail-verify=" + crypto.randomUUID().slice(0, 16);
    await env.DB.prepare("INSERT INTO custom_domains(id,user_id,domain_name,verification_token,status,created_at) VALUES(?,?,?,?,?,?)").bind(id, sess.subject_id, domainName, token, "pending", now()).run();
    return json(req, { ok: true, id, verificationToken: token, instructions: "Add a TXT record with the verification token, then configure MX/Email Routing to this Worker. Mark as verified in dashboard after setup." });
  }

  return json(req, { error: "Not found" }, 404);
}
};
