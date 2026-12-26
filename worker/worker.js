import decodeJpeg, { init as initJpegDec } from "@jsquash/jpeg/decode";
import encodeWebp, { init as initWebpEnc } from "@jsquash/webp/encode";
import resize, { initResize } from "@jsquash/resize";
import JPEG_DEC from "../node_modules/@jsquash/jpeg/codec/dec/mozjpeg_dec.wasm";
import WEBP_ENC from "../node_modules/@jsquash/webp/codec/enc/webp_enc.wasm";
import RESIZE_WASM from "../node_modules/@jsquash/resize/lib/resize/pkg/squoosh_resize_bg.wasm";

// Pictures are made at 1024 px (about 550 KB). Phones load them much faster as 640 px WebP (about 60 KB).
let squashReady;
const isWebp = (b) => b.byteLength > 12 && new Uint8Array(b, 8, 4).every((v, i) => v === [87, 69, 66, 80][i]);
async function smallPic(buf) {
  squashReady = squashReady || Promise.all([initJpegDec(JPEG_DEC), initWebpEnc(WEBP_ENC), initResize(RESIZE_WASM)]);
  await squashReady;
  const img = await decodeJpeg(buf);
  const r = img.width > 640 ? await resize(img, { width: 640, height: Math.round(640 * img.height / img.width) }) : img;
  return await encodeWebp(r, { quality: 72 });
}
async function tryShrink(buf) {
  try { if (isWebp(buf) || buf.byteLength < 150000) return buf; const out = await smallPic(buf); return out.byteLength < buf.byteLength ? out : buf; }
  catch (e) { console.error("shrink", e && e.message); return buf; }
}
const picType = (b) => (isWebp(b) ? "image/webp" : "image/jpeg");

// StoryMe AI worker (Cloudflare).
//  GET  /?p=<prompt>&s=<seed>[&t=<ticket>]  -> JPEG picture (Workers AI, cached)
//  GET  /me             (Bearer Firebase ID token) -> { credits, plan, admin }
//  POST /start          (Bearer)  -> uses 1 story credit, returns { ticket, credits }
//  POST /checkout       (Bearer) {plan}  -> { url } Stripe Checkout
//  POST /portal         (Bearer)  -> { url } Stripe customer portal
//  POST /webhook        Stripe events (signed)
//  POST /admin/grant    (Bearer, admin) {uid, credits} or {uid, plan, months}: gift a plan (no payment)
//  POST /forget         (Bearer) deletes the account record and the login (account deletion)
//  POST /log            {k,m,p,ua} error report from the website (stored in Firestore "logs", admin only)
//  POST /claim          (Bearer) {token} Turnstile check, then the welcome stories are given
//
// Secrets (Cloudflare > Worker > Settings > Variables and Secrets), typed by the owner:
//  FB_SA                 Firebase service account JSON (Project settings > Service accounts)
//  STRIPE_SECRET         Stripe secret key (sk_live_...)
//  STRIPE_WEBHOOK_SECRET Stripe webhook signing secret (whsec_...)
//  TURNSTILE_SECRET      Cloudflare Turnstile secret key (optional; with it, the welcome stories need a human check)
// Variable (plain text): TURNSTILE_SITEKEY  the public Turnstile site key shown to the browser
// While FB_SA is missing the worker behaves like before (pictures for the website only).

const ALLOWED = ["https://alfares8.github.io", "https://storyme.alfares-apps.de"];
const SITE = "https://storyme.alfares-apps.de";
const PROJECT = "storyme-ai-2746a";
const ADMIN_UIDS = ["JLb5RCSuOHWQJWSH2XiHetXhxwk2"];
// Welcome offer: free stories for new accounts, valid for the first 30 days.
const FREE_CREDITS = 5;
const FREE_DAYS = 30;
// Welcome offer: the Starter plan (4.99 €, 5 stories) free for one full month. Never touches a paying subscription.
const welcome = (a) => {
  const until = Date.now() + FREE_DAYS * 864e5, g = { bonus: FREE_CREDITS, bonusUntil: until, bonusPending: false };
  if (!(a && a.sub)) Object.assign(g, { plan: "starter", gift: true, giftUntil: until });
  return g;
};
// Fair-use limits for new pictures (each one costs Workers AI time; already painted pictures are free).
const PIC_DAY = 40;      // free accounts: new pictures per day (about 3 full stories)
const PIC_DAY_PAID = 150; // paying accounts: many full stories per day (only an abuse guard)
const STORY_PICS = 36;   // per story: cover + up to 10 pages, plus two full redraws – a paid story is never cut short
const TEXT_DAY = 80;       // free accounts: story-writing calls per day (about 5 stories)
const TEXT_DAY_PAID = 300; // paying accounts: abuse guard only
const STORY_HOURS = 48;  // a story ticket works this long
const avail = (a) => (a.credits || 0) + ((a.bonusUntil || 0) > Date.now() ? (a.bonus || 0) : 0);
// Prices in cents (EUR). credits = stories per month (subscriptions) or per purchase.
const PLANS = {
  starter: { name: "StoryMe Starter", amount: 499, credits: 5, sub: true },
  family: { name: "StoryMe Family", amount: 999, credits: 12, sub: true },
  single: { name: "StoryMe – 1 story", amount: 99, credits: 1, sub: false },
};

// Settings the owner can change on the admin page (stored in KV). Defaults = the plans above.
let CFG = null, CFG_AT = 0;
async function cfg(env) {
  if (CFG && Date.now() - CFG_AT < 30000) return CFG;
  let c = {};
  try { c = (env.IMGS && JSON.parse((await env.IMGS.get("cfg:site")) || "{}")) || {}; } catch (e) { c = {}; }
  CFG = c; CFG_AT = Date.now(); return c;
}
async function plans(env) {
  const c = await cfg(env), out = {};
  for (const [k, p] of Object.entries(PLANS)) {
    const o = (c.plans && c.plans[k]) || {};
    out[k] = { ...p, amount: Number.isInteger(o.amount) ? o.amount : p.amount, credits: Number.isInteger(o.credits) ? o.credits : p.credits };
  }
  return out;
}
// Monthly numbers for the admin page (stories, pictures, languages, categories, styles).
async function bump(env, add) {
  if (!env.IMGS) return;
  const key = "stats:" + new Date().toISOString().slice(0, 7);
  let s = {};
  try { s = JSON.parse((await env.IMGS.get(key)) || "{}"); } catch (e) { s = {}; }
  if (add.story) { s.stories = (s.stories || 0) + 1; s.pages = (s.pages || 0) + (+add.pages || 0);
    for (const f of ["lang", "cat", "style"]) if (add[f]) { s[f] = s[f] || {}; const v = String(add[f]).slice(0, 20); s[f][v] = (s[f][v] || 0) + 1; } }
  if (add.img) s.images = (s.images || 0) + 1;
  await env.IMGS.put(key, JSON.stringify(s));
}

const enc = new TextEncoder();
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const b64uStr = (s) => b64u(enc.encode(s));
const fromB64u = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");

function cors(req) {
  const o = req.headers.get("Origin") || "";
  return {
    "Access-Control-Allow-Origin": ALLOWED.includes(o) ? o : SITE,
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    Vary: "Origin",
  };
}
const json = (req, data, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...cors(req), "Content-Type": "application/json" } });

// ---------- Firebase ID token check ----------
let JWKS = null, JWKS_AT = 0;
async function verifyIdToken(token) {
  const [h, p, sig] = (token || "").split(".");
  if (!sig) throw new Error("token");
  const head = JSON.parse(new TextDecoder().decode(fromB64u(h)));
  const body = JSON.parse(new TextDecoder().decode(fromB64u(p)));
  const now = Date.now() / 1000;
  if (head.alg !== "RS256" || body.aud !== PROJECT || body.iss !== "https://securetoken.google.com/" + PROJECT || body.exp < now || !body.sub || (body.iat || 0) > now + 300) throw new Error("token");
  if (!JWKS || Date.now() - JWKS_AT > 3600e3) {
    JWKS = (await (await fetch("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com")).json()).keys;
    JWKS_AT = Date.now();
  }
  const jwk = JWKS.find((k) => k.kid === head.kid);
  if (!jwk) throw new Error("token");
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  if (!(await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, fromB64u(sig), enc.encode(h + "." + p)))) throw new Error("token");
  return { uid: body.sub, email: (body.email || "").toLowerCase(), verified: !!body.email_verified };
}
async function auth(req) {
  const m = (req.headers.get("Authorization") || "").match(/^Bearer (.+)$/);
  return verifyIdToken(m && m[1]);
}

// ---------- Firestore (service account) ----------
let GTOKEN = null, GTOKEN_AT = 0;
async function gToken(env) {
  if (GTOKEN && Date.now() - GTOKEN_AT < 50 * 60e3) return GTOKEN;
  const sa = JSON.parse(env.FB_SA);
  const now = Math.floor(Date.now() / 1000);
  const unsigned = b64uStr(JSON.stringify({ alg: "RS256", typ: "JWT" })) + "." +
    b64uStr(JSON.stringify({ iss: sa.client_email, scope: "https://www.googleapis.com/auth/cloud-platform", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }));
  const pem = sa.private_key.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const key = await crypto.subtle.importKey("pkcs8", Uint8Array.from(atob(pem), (c) => c.charCodeAt(0)), { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const jwt = unsigned + "." + b64u(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, enc.encode(unsigned)));
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: "grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=" + jwt });
  const d = await r.json();
  if (!d.access_token) throw new Error("google token");
  GTOKEN = d.access_token; GTOKEN_AT = Date.now();
  return GTOKEN;
}
const FS = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;
async function fs(env, path, opt = {}) {
  const r = await fetch(path.startsWith("http") ? path : FS + path, { ...opt, headers: { Authorization: "Bearer " + (await gToken(env)), "Content-Type": "application/json" } });
  if (r.status === 404) return null;
  const d = await r.json();
  if (!r.ok) throw new Error("firestore " + r.status + " " + JSON.stringify(d).slice(0, 200));
  return d;
}
const val = (v) => typeof v === "number" ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v }) : typeof v === "boolean" ? { booleanValue: v } : v === null ? { nullValue: null } : { stringValue: String(v) };
const unval = (f) => Object.fromEntries(Object.entries(f || {}).map(([k, v]) => [k, "integerValue" in v ? +v.integerValue : "doubleValue" in v ? v.doubleValue : "booleanValue" in v ? v.booleanValue : "nullValue" in v ? null : v.stringValue]));
const fields = (o) => ({ fields: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, val(v)])) });

// Read the account doc, creating it with the free credit on first use.
async function account(env, u) {
  const d = await fs(env, `/users/${u.uid}`);
  if (d && d.fields) {
    const a = unval(d.fields);
    // Welcome stories are given once the email address is confirmed.
    if (a.gift && (a.giftUntil || 0) < Date.now() && !a.sub) {
      const g = { plan: "free", gift: false, giftUntil: 0 };
      await update(env, u.uid, g);
      Object.assign(a, g);
    }
    if (a.bonusPending && u.verified && !env.TURNSTILE_SECRET) {
      const g = welcome(a);
      await update(env, u.uid, g);
      Object.assign(a, g);
    }
    return a;
  }
  const now = u.verified && !env.TURNSTILE_SECRET;
  const fresh = { credits: 0, bonus: 0, bonusUntil: 0, bonusPending: true, plan: "free", email: u.email, created: Date.now(), stories: 0, ...(now ? welcome(null) : {}) };
  await fs(env, `/users/${u.uid}?currentDocument.exists=false`, { method: "PATCH", body: JSON.stringify(fields(fresh)) }).catch(() => {});
  return unval((await fs(env, `/users/${u.uid}`)).fields);
}
async function update(env, uid, data) {
  const mask = Object.keys(data).map((k) => "updateMask.fieldPaths=" + k).join("&");
  return fs(env, `/users/${uid}?${mask}`, { method: "PATCH", body: JSON.stringify(fields(data)) });
}
async function addCredits(env, uid, n, extra = {}) {
  const name = `projects/${PROJECT}/databases/(default)/documents/users/${uid}`;
  return fs(env, FS.replace(/\/documents$/, "/documents:commit"), {
    method: "POST",
    body: JSON.stringify({ writes: [{ update: { name, ...fields(extra) }, updateMask: { fieldPaths: Object.keys(extra) }, updateTransforms: [{ fieldPath: "credits", increment: val(n) }] }] }),
  });
}
// Use one credit atomically (transaction). Returns credits left, or -1 when there are none.
async function useCredit(env, uid) {
  const base = FS.replace(/\/documents$/, "/documents");
  for (let attempt = 0; attempt < 3; attempt++) {
    const tx = (await fs(env, base + ":beginTransaction", { method: "POST", body: "{}" })).transaction;
    const doc = await fs(env, `/users/${uid}?transaction=${encodeURIComponent(tx)}`);
    const a = unval(doc && doc.fields);
    if (!(avail(a) > 0)) { await fs(env, base + ":rollback", { method: "POST", body: JSON.stringify({ transaction: tx }) }); return -1; }
    const name = `projects/${PROJECT}/databases/(default)/documents/users/${uid}`;
    // The free welcome stories are used first, then paid ones.
    const useBonus = (a.bonusUntil || 0) > Date.now() && (a.bonus || 0) > 0;
    const next = useBonus ? { bonus: a.bonus - 1 } : { credits: a.credits - 1 };
    try {
      await fs(env, base + ":commit", { method: "POST", body: JSON.stringify({ transaction: tx, writes: [{ update: { name, ...fields({ ...next, stories: (a.stories || 0) + 1, last: Date.now() }) }, updateMask: { fieldPaths: [...Object.keys(next), "stories", "last"] } }] }) });
      return avail(a) - 1;
    } catch (e) { if (attempt === 2) throw e; }
  }
}

// ---------- error log (Firestore "logs", read on the admin page) ----------
let LOG_MIN = 0, LOG_N = 0;
// Every payment is kept (kind "pay") so the admin page can list each plan's purchases.
async function payLog(env, p) {
  if (!env.FB_SA) { console.error("payLog skipped: FB_SA missing"); return; }
  const rec = { k: "pay", m: `${p.plan} ${((+p.amount || 0) / 100).toFixed(2)} € ${p.kind}`, p: String(p.email || "").slice(0, 120), uid: p.uid, plan: p.plan, amount: +p.amount || 0, kind: p.kind, at: Date.now() };
  // Never fail the webhook for a log write, but make the failure visible in Cloudflare logs.
  await fs(env, "/logs", { method: "POST", body: JSON.stringify(fields(rec)) }).catch((e) => console.error("payLog write failed", String(e && e.message).slice(0, 200)));
}
async function logErr(env, rec) {
  if (!env.FB_SA) return;
  const m = Math.floor(Date.now() / 6e4);
  if (m !== LOG_MIN) { LOG_MIN = m; LOG_N = 0; }
  if (++LOG_N > 20) return; // at most 20 reports a minute per server
  const clean = Object.fromEntries(Object.entries(rec).map(([k, v]) => [k, typeof v === "string" ? v.slice(0, 300) : v]));
  await fs(env, "/logs", { method: "POST", body: JSON.stringify(fields({ ...clean, at: Date.now() })) }).catch(() => {});
}

// ---------- picture tickets ----------
async function ticketKey(env) {
  const raw = await crypto.subtle.digest("SHA-256", enc.encode("storyme-ticket:" + JSON.parse(env.FB_SA).private_key));
  return crypto.subtle.importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}
async function makeTicket(env, data) {
  const body = b64uStr(JSON.stringify(data));
  return body + "." + b64u(await crypto.subtle.sign("HMAC", await ticketKey(env), enc.encode(body)));
}
async function readTicket(env, t) {
  const [body, sig] = (t || "").split(".");
  if (!sig) return null;
  if (!(await crypto.subtle.verify("HMAC", await ticketKey(env), fromB64u(sig), enc.encode(body)))) return null;
  return JSON.parse(new TextDecoder().decode(fromB64u(body)));
}

// ---------- Stripe ----------
async function stripe(env, path, params, method) {
  const body = new URLSearchParams();
  const add = (k, v) => { if (v && typeof v === "object") for (const [kk, vv] of Object.entries(v)) add(`${k}[${kk}]`, vv); else if (v !== undefined) body.append(k, String(v)); };
  for (const [k, v] of Object.entries(params || {})) add(k, v);
  const r = await fetch("https://api.stripe.com/v1/" + path, { method: method || (params ? "POST" : "GET"), headers: { Authorization: "Bearer " + env.STRIPE_SECRET, "Content-Type": "application/x-www-form-urlencoded" }, body: params ? body : undefined });
  const d = await r.json();
  if (!r.ok) throw new Error("stripe: " + (d.error && d.error.message));
  return d;
}
async function stripeSigOk(env, payload, header) {
  const parts = Object.fromEntries((header || "").split(",").map((x) => x.split("=")));
  const sigs = (header || "").split(",").filter((x) => x.startsWith("v1=")).map((x) => x.slice(3));
  if (!parts.t || !sigs.length || Math.abs(Date.now() / 1000 - +parts.t) > 600) return false;
  const key = await crypto.subtle.importKey("raw", enc.encode(env.STRIPE_WEBHOOK_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mine = hex(await crypto.subtle.sign("HMAC", key, enc.encode(parts.t + "." + payload)));
  return sigs.includes(mine);
}


// Thank-you email after a paid purchase (Resend, free tier). Needs env.RESEND_KEY and env.MAIL_FROM.
async function ctx_thanks(env, o, plan) {
  const to = o.customer_details && o.customer_details.email;
  if (!to || !env.RESEND_KEY || !env.MAIL_FROM) {
    console.log("thanks email skipped", { hasTo: !!to, hasKey: !!env.RESEND_KEY, hasFrom: !!env.MAIL_FROM });
    return;
  }
  const amount = ((o.amount_total || 0) / 100).toFixed(2) + " " + String(o.currency || "eur").toUpperCase();
  const key = (o.metadata && o.metadata.plan) || "";
  const lang = ["ar", "en"].includes(o.metadata && o.metadata.lang) ? o.metadata.lang : "de";
  const T = {
    de: { s: "StoryMe AI – Vielen Dank für Ihren Kauf", h: "Vielen Dank für Ihren Kauf bei StoryMe AI!", p: "Paket", a: "Betrag", n: "Belegnummer", c: "Ihre Geschichten-Guthaben sind jetzt auf Ihrem Konto verfügbar.", f: "Dies ist eine automatische Nachricht. Ihre Quittung kommt separat von Stripe.", names: { single: "1 Geschichte", starter: "Starter (monatlich)", family: "Familie (monatlich)" } },
    en: { s: "StoryMe AI – Thank you for your purchase", h: "Thank you for your purchase at StoryMe AI!", p: "Plan", a: "Amount", n: "Reference", c: "Your story credits are now available in your account.", f: "This is an automatic message. Your receipt comes separately from Stripe.", names: { single: "1 story", starter: "Starter (monthly)", family: "Family (monthly)" } },
    ar: { s: "StoryMe AI – شكرًا لشرائك", h: "شكرًا لشرائك من StoryMe AI!", p: "الباقة", a: "المبلغ", n: "رقم العملية", c: "رصيد القصص صار متاحًا في حسابك الآن.", f: "هذه رسالة تلقائية. يصلك الإيصال من Stripe في رسالة منفصلة.", names: { single: "قصة واحدة", starter: "المبتدئة (شهريًا)", family: "العائلة (شهريًا)" } },
  }[lang];
  const name = T.names[key] || (plan && plan.name) || key;
  const dir = lang === "ar" ? "rtl" : "ltr";
  const html = `<div dir="${dir}" style="font-family:system-ui,sans-serif;line-height:1.7">
<h2>${T.h}</h2>
<p>${T.p}: <b>${name}</b><br>${T.a}: <b>${amount}</b><br>${T.n}: ${String(o.id).slice(-12)}</p>
<p>${T.c}</p>
<p style="color:#666;font-size:13px">${T.f}</p></div>`;
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: "Bearer " + env.RESEND_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ from: env.MAIL_FROM, to: [to], subject: T.s, html }),
  });
  // Log the result so failures are visible in Cloudflare logs (never log keys).
  console.log("thanks email result", r.status, (await r.text()).slice(0, 300));
}

async function handleWebhook(req, env) {
  const payload = await req.text();
  if (!(await stripeSigOk(env, payload, req.headers.get("Stripe-Signature")))) return new Response("bad signature", { status: 400 });
  const ev = JSON.parse(payload);
  const o = ev.data.object;
  // Each event is applied once.
  const seen = await fs(env, `/events/${ev.id}`);
  if (seen) return new Response("ok");
  // Each event is applied once: claim it first (fails if it already exists).
  try { await fs(env, `/events/${ev.id}?currentDocument.exists=false`, { method: "PATCH", body: JSON.stringify(fields({ type: ev.type, at: Date.now() })) }); }
  catch (e) {
    // Only "already exists" means the event was applied before. Any other failure must make Stripe retry.
    if (!/firestore (409|412)/.test(String(e && e.message))) { console.error("webhook claim failed", ev.id, String(e && e.message).slice(0, 200)); throw e; }
    return new Response("ok");
  }
  try {
  // Paid now (card, wallets) or later (SEPA and other delayed methods).
  if ((ev.type === "checkout.session.completed" && o.payment_status === "paid") || ev.type === "checkout.session.async_payment_succeeded") {
    const uid = o.client_reference_id, plan = (await plans(env))[o.metadata && o.metadata.plan];
    if (!uid || !plan) console.error("webhook paid but missing uid/plan", ev.id, String(uid || ""), String(o.metadata && o.metadata.plan));
    if (uid && plan) {
      const extra = { customer: o.customer || "" };
      if (plan.sub) Object.assign(extra, { plan: o.metadata.plan, sub: o.subscription || "", gift: false, giftUntil: 0 });
      await addCredits(env, uid, plan.credits, extra);
      console.log("webhook credits added", ev.id, o.metadata.plan, plan.credits, uid);
      await payLog(env, { uid, plan: o.metadata.plan, amount: o.amount_total || plan.amount, email: (o.customer_details && o.customer_details.email) || o.customer_email || "", kind: "new" });
      // Await it: a fire-and-forget fetch can be cut off when the Worker returns the response.
      try { await ctx_thanks(env, o, plan); } catch (e) { console.error("thanks email error", String(e && e.message).slice(0, 200)); }
    }
  } else if (ev.type === "invoice.paid" && o.billing_reason === "subscription_cycle") {
    // Monthly renewal: new credits for the month.
    const subId = o.subscription || (o.parent && o.parent.subscription_details && o.parent.subscription_details.subscription);
    const sub = await stripe(env, "subscriptions/" + subId);
    const uid = sub.metadata && sub.metadata.uid, plan = (await plans(env))[sub.metadata && sub.metadata.plan];
    if (uid && plan) {
      await addCredits(env, uid, plan.credits, { plan: sub.metadata.plan });
      await payLog(env, { uid, plan: sub.metadata.plan, amount: o.amount_paid || plan.amount, email: o.customer_email || "", kind: "renewal" });
    }
  } else if (ev.type === "customer.subscription.deleted") {
    const uid = o.metadata && o.metadata.uid;
    if (uid) await update(env, uid, { plan: "free", sub: "" });
  }
  } catch (e) {
    // Release the claim so Stripe's retry can apply the event later.
    await fs(env, `/events/${ev.id}`, { method: "DELETE" }).catch(() => {});
    throw e;
  }
  return new Response("ok");
}

// ---------- story text ----------
// Compared on 26.12.2026 with the same story: Gemma 4 wrote the best Arabic (right verb forms, no foreign signs) and needs about
// a fifth of the free daily allowance of the big Llama. If one is retired, busy or too slow, the next one writes.
const WRITERS = ["@cf/google/gemma-4-26b-a4b-it", "@cf/meta/llama-4-scout-17b-16e-instruct", "@cf/mistralai/mistral-small-3.1-24b-instruct", "@cf/meta/llama-3.1-8b-instruct-fast"];
const PAGE_WRITERS = ["@cf/google/gemma-4-26b-a4b-it", "@cf/meta/llama-3.3-70b-instruct-fp8-fast", "@cf/meta/llama-3.1-8b-instruct-fast"];
const PLAN_MS = 60000, PAGE_MS = 9000;   // the site waits 15 seconds for a page
const within = (p, ms) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error("slow")), ms); })]).finally(() => clearTimeout(t)); };
const TRY_MODELS = ["@cf/google/gemma-4-26b-a4b-it", "@cf/qwen/qwen3.8-27b", "@cf/zai-org/glm-4.7-flash", "@cf/openai/gpt-oss-120b", "@cf/meta/llama-4-scout-17b-16e-instruct", "@cf/mistralai/mistral-small-3.1-24b-instruct", "@cf/meta/llama-3.3-70b-instruct-fp8-fast", "@cf/meta/llama-3.1-8b-instruct-fast"];
// One question to one model; returns the plain text. Models answer in three different shapes.
async function askModel(env, model, sys, user, max) {
  const q = { messages: [{ role: "system", content: sys }, { role: "user", content: user }] };
  // Newer models would first think aloud (slow, uses up the answer length): switched off.
  if (/gemma-4|glm-|qwen3/.test(model)) { q.max_completion_tokens = max; q.chat_template_kwargs = { enable_thinking: false }; } else q.max_tokens = max;
  const out = await env.AI.run(model, q);
  const r = out && out.response;
  const oa = out && Array.isArray(out.output) ? (out.output.find((o) => o.type === "message") || {}).content : null;
  return typeof out === "string" ? out
    : typeof r === "string" ? r
    : r && typeof r === "object" ? JSON.stringify(r)
    : oa && oa[0] && oa[0].text ? oa[0].text
    : String((out && out.choices && out.choices[0] && out.choices[0].message && out.choices[0].message.content) || "");
}

// ---------- pictures ----------
async function picture(req, env, ctx, url) {
  const c = { "Access-Control-Allow-Origin": "*" };
  const ref = req.headers.get("Referer") || req.headers.get("Origin") || "";
  if (!ALLOWED.some((a) => ref.startsWith(a))) return new Response("forbidden", { status: 403, headers: c });
  const prompt = (url.searchParams.get("p") || "").slice(0, 1800).trim();
  const seed = Math.abs(parseInt(url.searchParams.get("s") || "1", 10) || 1) % 2147483647;
  if (prompt.length < 5) return new Response("missing prompt", { status: 400, headers: c });

  const cacheKey = new Request(`https://cache.storyme/v2/${seed}/${encodeURIComponent(prompt)}`);
  const hit = await caches.default.match(cacheKey);
  if (hit) return hit;
  const imgHeaders = { ...c, "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=31536000, immutable" };
  // Permanent store (Workers KV): every picture is painted only once, ever.
  const kvKey = env.IMGS ? hex(await crypto.subtle.digest("SHA-256", enc.encode(seed + "|" + prompt))) : null;
  if (kvKey) {
    let stored = await env.IMGS.get(kvKey, "arrayBuffer");
    if (stored) {
      // Older big pictures are made small once and stored again.
      if (!isWebp(stored)) { const small = await tryShrink(stored); if (small !== stored) { stored = small; const keep = small.slice(0); ctx.waitUntil(env.IMGS.put(kvKey, keep).catch(() => {})); } }
      const res = new Response(stored, { headers: { ...imgHeaders, "Content-Type": picType(stored) } });
      ctx.waitUntil(caches.default.put(cacheKey, res.clone()));
      return res;
    }
  }
  // New pictures need a ticket from a signed-in account (once payments are switched on).
  if (env.FB_SA) {
    const tk = await readTicket(env, url.searchParams.get("t"));
    if (!tk) return new Response("ticket", { status: 402, headers: c });
    // The owner (admin) can paint the ready-made site pictures without the daily limit.
    if (env.IMGS && tk.u && !ADMIN_UIDS.includes(tk.u)) {
      if (tk.at && Date.now() - tk.at > STORY_HOURS * 36e5) return new Response("ticket", { status: 402, headers: c });
      const day = new Date().toISOString().slice(0, 10);
      const dKey = `n:${tk.u}:${day}`, sKey = tk.at ? `s:${tk.u}:${tk.at}` : null;
      const [dN, sN] = await Promise.all([env.IMGS.get(dKey), sKey ? env.IMGS.get(sKey) : null]);
      const dayMax = tk.p ? PIC_DAY_PAID : PIC_DAY;
      if (+dN >= dayMax || (sKey && +sN >= STORY_PICS)) { ctx.waitUntil(logErr(env, { k: "limit", m: (+dN >= dayMax ? "day " : "story ") + "limit", u: tk.u })); return new Response("limit", { status: 429, headers: { ...c, "X-Limit": "1" } }); }
      const opt = { expirationTtl: 3 * 86400 };
      ctx.waitUntil(Promise.all([env.IMGS.put(dKey, String(+dN + 1), opt), sKey ? env.IMGS.put(sKey, String(+sN + 1), opt) : null]).catch(() => {}));
    }
  }
  try {
    const out = await env.AI.run("@cf/black-forest-labs/flux-1-schnell", { prompt, steps: 4 });
    ctx.waitUntil(bump(env, { img: 1 }).catch(() => {}));
    const b64 = typeof out === "string" ? out : out.image;
    const raw = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0)).buffer;
    const bytes = await tryShrink(raw);
    // Keep a separate copy for the permanent store: a Response may take over its buffer.
    const keep = kvKey ? bytes.slice(0) : null;
    const res = new Response(bytes, { headers: { ...imgHeaders, "Content-Type": picType(bytes) } });
    ctx.waitUntil(caches.default.put(cacheKey, res.clone()));
    if (kvKey) ctx.waitUntil(env.IMGS.put(kvKey, keep).catch((e) => console.error("kv put", e && e.message)));
    return res;
  } catch (e) {
    ctx.waitUntil(logErr(env, { k: "ai", m: String(e && e.message) }));
    return new Response("busy: " + (e && e.message), { status: 429, headers: c });
  }
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (req.method === "OPTIONS") return new Response(null, { headers: cors(req) });
    if (url.pathname === "/health") return new Response("ok", { headers: cors(req) });
    if (url.pathname === "/" && req.method === "GET") return picture(req, env, ctx, url);
    // Story text (Workers AI). Needs the same signed-in ticket as the pictures.
    if (url.pathname === "/text" && req.method === "POST") {
      const o = req.headers.get("Origin") || "";
      if (!ALLOWED.includes(o)) return new Response("forbidden", { status: 403, headers: cors(req) });
      let tk = null;
      if (env.FB_SA) {
        tk = await readTicket(env, url.searchParams.get("t"));
        if (!tk) return json(req, { error: "ticket" }, 402);
        // Fair use: story writing per account and day (a 10-page story needs about 15 calls).
        if (env.IMGS && tk.u && !ADMIN_UIDS.includes(tk.u)) {
          const xKey = `x:${tk.u}:${new Date().toISOString().slice(0, 10)}`, xN = +(await env.IMGS.get(xKey)) || 0;
          if (xN >= (tk.p ? TEXT_DAY_PAID : TEXT_DAY)) { ctx.waitUntil(logErr(env, { k: "limit", m: "text day limit", u: tk.u })); return json(req, { error: "limit" }, 429); }
          ctx.waitUntil(env.IMGS.put(xKey, String(xN + 1), { expirationTtl: 2 * 86400 }).catch(() => {}));
        }
      }
      let body;
      try { body = await req.json(); } catch (e) { return json(req, { error: "bad" }, 400); }
      const sys = String(body.system || "").slice(0, 4000);
      const user = String(body.user || "").slice(0, 12000);
      // The owner can try one other model with a real story before it is switched on for everybody.
      const one = tk && ADMIN_UIDS.includes(tk.u) && TRY_MODELS.includes(body.model) ? [body.model] : null;
      let lastErr = "", quota = 0;
      // Phones (iPhone) cut a silent connection, so the answer is sent as a stream: a space every few
      // seconds while the AI writes, then the finished JSON. The server checks each model's answer and
      // only sends a complete story; a broken answer goes to the next model.
      if (body.stream) {
        const { readable, writable } = new TransformStream();
        const w = writable.getWriter(), te = new TextEncoder();
        const ping = setInterval(() => w.write(te.encode(" ")).catch(() => {}), 4000);
        ctx.waitUntil((async () => {
          let out = null, last = "";
          for (const model of one || WRITERS) {
            try {
              const t = await within(askModel(env, model, sys, user, 3000), PLAN_MS);
              const c = t.replace(/^```(json)?/, "").replace(/```$/, "").trim(), i = c.indexOf("{"), j = c.lastIndexOf("}");
              const o = i >= 0 && j > i ? JSON.parse(c.slice(i, j + 1)) : null;
              if (o && (!Array.isArray(o.pages) || o.pages.length) ) { out = c.slice(i, j + 1); break; }
              last = model + ": no story";
            } catch (e) {
              last = model + ": " + String(e && e.message).slice(0, 200);
              if (/4006|daily free allocation/i.test(last)) { quota = 1; break; }
            }
          }
          clearInterval(ping);
          if (!out) await logErr(env, { k: "ai", m: "text " + last });
          await w.write(te.encode(JSON.stringify(out ? { choices: [{ message: { content: out } }] } : { error: quota ? "quota" : "busy" })));
          await w.close();
        })());
        return new Response(readable, { headers: { ...cors(req), "Content-Type": "application/json", "Cache-Control": "no-store" } });
      }
      const page = body.task === "page", list = one || (page ? PAGE_WRITERS : WRITERS);
      for (const model of list) {
        try {
          const text = await within(askModel(env, model, sys, user, page ? 900 : 3000), page ? PAGE_MS : PLAN_MS);
          if (text.trim().length > 20) return json(req, { choices: [{ message: { content: text } }] });
          lastErr = model + ": empty";
        } catch (e) {
          lastErr = model + ": " + String(e && e.message).slice(0, 200);
          if (/4006|daily free allocation/i.test(lastErr)) { quota = 1; break; } // free daily AI units used up: same for every model
        }
      }
      ctx.waitUntil(logErr(env, { k: "ai", m: "text " + lastErr }));
      return json(req, { error: quota ? "quota" : "busy" }, 429);
    }
    // Anonymous visit count (no IP, no cookie): one hit per browser tab session.
    if (url.pathname === "/hit" && req.method === "POST") {
      const o = req.headers.get("Origin") || "";
      if (!ALLOWED.includes(o) || !env.IMGS) return new Response(null, { status: 204, headers: cors(req) });
      let b = {}; try { b = await req.json(); } catch (e) { b = {}; }
      const clean = (v, d) => String(v || d).toLowerCase().replace(/[^a-z0-9.\-]/g, "").slice(0, 40) || d;
      const key = "visits:" + new Date().toISOString().slice(0, 10);
      ctx.waitUntil((async () => {
        let s = {}; try { s = JSON.parse((await env.IMGS.get(key)) || "{}"); } catch (e) { s = {}; }
        s.n = (s.n || 0) + 1;
        for (const [f, v] of [["ref", clean(b.r, "direkt")], ["lang", clean(b.l, "?")]]) { s[f] = s[f] || {}; if (Object.keys(s[f]).length < 40 || s[f][v]) s[f][v] = (s[f][v] || 0) + 1; }
        await env.IMGS.put(key, JSON.stringify(s), { expirationTtl: 60 * 60 * 24 * 120 });
      })());
      return new Response(null, { status: 204, headers: cors(req) });
    }
    if (url.pathname === "/log" && req.method === "POST") {
      const o = req.headers.get("Origin") || "";
      if (!ALLOWED.includes(o)) return new Response("forbidden", { status: 403 });
      const ip = req.headers.get("CF-Connecting-IP") || "?";
      if (env.IMGS) {
        const lKey = `l:${ip}:${new Date().toISOString().slice(0, 13)}`, lN = +(await env.IMGS.get(lKey)) || 0;
        if (lN >= 30) return new Response(null, { status: 204, headers: cors(req) }); // too many reports from one visitor this hour: ignore quietly
        ctx.waitUntil(env.IMGS.put(lKey, String(lN + 1), { expirationTtl: 7200 }).catch(() => {}));
      }
      const b = await req.text();
      if (b.length < 4000) { try { const j = JSON.parse(b); ctx.waitUntil(logErr(env, { k: String(j.k || "?"), m: String(j.m || ""), p: String(j.p || ""), ua: String(j.ua || ""), app: !!j.app })); } catch (e) {} }
      return new Response(null, { status: 204, headers: cors(req) });
    }
    if (!env.FB_SA) return json(req, { error: "off" }, 503);
    // Check the service account text once (shows only its shape, never its content).
    try { const sa = JSON.parse(env.FB_SA); if (!sa.private_key || !sa.client_email) throw new Error("fields"); }
catch (e) { ctx.waitUntil(logErr(env, { k: "cfg", m: "FB_SA invalid " + (e instanceof SyntaxError ? "json" : "fields") })); return json(req, { error: "config" }, 503); }
    try {
      if (url.pathname === "/webhook" && req.method === "POST") return await handleWebhook(req, env);
      // Public settings: plan prices and extra story instructions (changed on the admin page).
      if (url.pathname === "/config" && req.method === "GET") {
        const c = await cfg(env), p = await plans(env);
        return json(req, { plans: Object.fromEntries(Object.entries(p).map(([k, v]) => [k, { amount: v.amount, credits: v.credits, sub: v.sub }])), prompt: String(c.prompt || "") });
      }
      // Shared story: anyone with the private link can read it (no login).
      if (url.pathname === "/share" && req.method === "GET") {
        const id = url.searchParams.get("id") || "";
        if (!/^[a-z0-9]{8,24}$/.test(id) || !env.IMGS) return json(req, { error: "id" }, 400);
        const s = await env.IMGS.get("sh:" + id);
        return s ? new Response(s, { headers: { ...cors(req), "Content-Type": "application/json", "Cache-Control": "public, max-age=300", "X-Robots-Tag": "noindex" } }) : json(req, { error: "gone" }, 404);
      }
      const u = await auth(req).catch(() => null);
      if (!u) return json(req, { error: "auth" }, 401);
      const admin = !!u.verified && ADMIN_UIDS.includes(u.uid);

      if (url.pathname === "/me") {
        const a = await account(env, u);
        // Everyone gets a ticket for avatars; story pictures use the story ticket.
        return json(req, { credits: avail(a), bonus: (a.bonusUntil || 0) > Date.now() ? (a.bonus || 0) : 0, bonusUntil: a.bonusUntil || 0, freeOffer: FREE_CREDITS, bonusPending: !!a.bonusPending, stripe: !!(a.customer && a.sub), gift: !!(a.gift && (a.giftUntil || 0) > Date.now()), giftUntil: a.giftUntil || 0, human: !!(env.TURNSTILE_SECRET && a.bonusPending && u.verified), siteKey: env.TURNSTILE_SITEKEY || "", plan: a.plan || "free", admin, pay: !!env.STRIPE_SECRET, ticket: await makeTicket(env, { u: u.uid }), plans: Object.fromEntries(Object.entries(await plans(env)).map(([k, p]) => [k, { amount: p.amount, credits: p.credits, sub: p.sub }])) });
      }
      if (url.pathname === "/claim" && req.method === "POST") {
        const a = await account(env, u);
        if (!a.bonusPending) return json(req, { ok: true, credits: avail(a) });
        if (!u.verified) return json(req, { error: "verify" }, 403);
        const { token } = await req.json().catch(() => ({}));
        if (env.TURNSTILE_SECRET) {
          const f = new FormData();
          f.append("secret", env.TURNSTILE_SECRET); f.append("response", String(token || "")); f.append("remoteip", req.headers.get("CF-Connecting-IP") || "");
          let r = {};
          try { r = await (await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: f })).json(); } catch (e) { r = { "error-codes": ["fetch-failed"] }; }
          if (!r.success) {
            const codes = (r["error-codes"] || []).join(",");
            ctx.waitUntil(logErr(env, { k: "turnstile", m: "claim failed: " + codes, u: u.uid }));
            // A setup problem on our side (wrong/missing secret, Cloudflare unreachable) must never block a real family.
            const ourFault = /secret|internal-error|fetch-failed/.test(codes);
            if (!ourFault) return json(req, { error: "human", codes }, 403);
          }
        }
        const g = welcome(a);
        await update(env, u.uid, g);
        return json(req, { ok: true, credits: avail({ ...a, ...g }) });
      }
      if (url.pathname === "/start" && req.method === "POST") {
        const a = await account(env, u);
        const left = await useCredit(env, u.uid);
        if (left < 0) return json(req, { error: "credits", credits: 0 }, 402);
        const paid = !!(a && (a.customer || (a.plan && a.plan !== "free")));
        const info = await req.json().catch(() => ({}));
        ctx.waitUntil(bump(env, { story: 1, lang: info.lang, cat: info.cat, style: info.style, pages: info.pages }).catch(() => {}));
        return json(req, { credits: left, ticket: await makeTicket(env, { u: u.uid, at: Date.now(), ...(paid ? { p: 1 } : {}) }) });
      }
      if (url.pathname === "/checkout" && req.method === "POST") {
        if (!env.STRIPE_SECRET) return json(req, { error: "pay off" }, 503);
        const { plan: key, lang } = await req.json();
        const plan = (await plans(env))[key];
        if (!plan) return json(req, { error: "plan" }, 400);
        const a = await account(env, u);
        // Already subscribed: never start a second subscription (double payment). Open the customer portal instead.
        if (plan.sub && a.sub && a.plan && a.plan !== "free" && a.customer) {
          const ps = await stripe(env, "billing_portal/sessions", { customer: a.customer, return_url: SITE + "/#account" });
          return json(req, { url: ps.url, already: a.plan });
        }
        const NAMES = { de: { starter: "StoryMe Starter", family: "StoryMe Familie", single: "StoryMe – 1 Geschichte" }, ar: { starter: "StoryMe – الباقة المبتدئة", family: "StoryMe – باقة العائلة", single: "StoryMe – قصة واحدة" } };
        const pname = (NAMES[lang] && NAMES[lang][key]) || plan.name;
        const line = { price_data: { currency: "eur", unit_amount: plan.amount, product_data: { name: pname }, ...(plan.sub ? { recurring: { interval: "month" } } : {}) }, quantity: 1 };
        const sessionFor = (customerId) => stripe(env, "checkout/sessions", {
          mode: plan.sub ? "subscription" : "payment",
          client_reference_id: u.uid,
          ...(customerId ? { customer: customerId } : { customer_email: u.email || undefined }),
          ...(plan.sub || customerId ? {} : { customer_creation: "always" }),
          "line_items[0]": line,
          metadata: { uid: u.uid, plan: key, lang: ["ar", "de", "en"].includes(lang) ? lang : "de" },
          ...(plan.sub ? { subscription_data: { metadata: { uid: u.uid, plan: key } } } : {}),
          locale: ["de", "en"].includes(lang) ? lang : "auto",
          allow_promotion_codes: "true",   // discount codes made in the Stripe dashboard (Products > Coupons)
          success_url: SITE + "/#account?paid=1",
          cancel_url: SITE + "/#pricing",
        });
        // A stored customer may belong to another Stripe account/mode (e.g. test vs live). Then Stripe answers "No such customer": start fresh instead of failing.
        let s;
        try {
          s = await sessionFor(a.customer || null);
        } catch (e) {
          if (!a.customer || !/No such customer/i.test(String(e && e.message))) throw e;
          console.error("stale customer, retrying without it", a.customer);
          s = await sessionFor(null);
        }
        return json(req, { url: s.url });
      }
      if (url.pathname === "/share" && req.method === "POST") {
        if (!env.IMGS) return json(req, { error: "off" }, 503);
        const { story: s } = await req.json().catch(() => ({}));
        if (!s || !Array.isArray(s.pages) || !s.pages.length) return json(req, { error: "story" }, 400);
        // Only what the reader needs; no account data.
        const pick = (o, k) => Object.fromEntries(k.filter((x) => o && o[x] != null).map((x) => [x, o[x]]));
        const copy = { ...pick(s, ["id", "title", "subtitle", "lang", "cat", "style", "animal", "seed", "moral", "cover_img", "created", "pp", "pv", "companion_look", "cast"]),
          kid: pick(s.kid, ["name", "age", "gender", "skin", "hairC", "hair", "shirt"]),
          kids2: (s.kids2 || []).slice(0, 3).map((k) => pick(k, ["name", "age", "gender", "skin", "hairC", "hair", "shirt"])),
          pages: s.pages.slice(0, 16).map((p) => pick(p, ["text", "img", "scene", "time", "mood", "pose", "animal", "focus", "focusWord"])) };
        const body = JSON.stringify(copy);
        if (body.length > 150000) return json(req, { error: "big" }, 413);
        const id = [...crypto.getRandomValues(new Uint8Array(12))].map((b) => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");
        await env.IMGS.put("sh:" + id, body, { metadata: { u: u.uid } });
        return json(req, { id });
      }
      if (url.pathname === "/portal" && req.method === "POST") {
        const a = await account(env, u);
        if (!a.customer) return json(req, { error: "no customer" }, 400);
        const s = await stripe(env, "billing_portal/sessions", { customer: a.customer, return_url: SITE + "/#account" });
        return json(req, { url: s.url });
      }
      if (url.pathname === "/forget" && req.method === "POST") {
        const old = await fs(env, `/users/${u.uid}`);
        const subId = old && old.fields && unval(old.fields).sub;
        if (subId && env.STRIPE_SECRET) await stripe(env, "subscriptions/" + subId, null, "DELETE").catch((e) => console.error("cancel sub", e.message));
        await fs(env, `/users/${u.uid}`, { method: "DELETE" });
        const r = await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts:delete`, { method: "POST", headers: { Authorization: "Bearer " + (await gToken(env)), "Content-Type": "application/json" }, body: JSON.stringify({ localId: u.uid }) });
        if (!r.ok) throw new Error("delete login " + r.status);
        return json(req, { ok: true });
      }
      if (url.pathname === "/admin/config" && req.method === "POST") {
        if (!admin) return json(req, { error: "forbidden" }, 403);
        const b = await req.json().catch(() => ({}));
        const c = await cfg(env), next = { ...c, plans: { ...(c.plans || {}) } };
        for (const k of Object.keys(PLANS)) {
          const o = b.plans && b.plans[k];
          if (!o) continue;
          const amount = Math.round(+o.amount), credits = Math.round(+o.credits);
          if (!(amount >= 50 && amount <= 10000) || !(credits >= 1 && credits <= 100)) return json(req, { error: "range", plan: k }, 400);
          next.plans[k] = { amount, credits };
        }
        if (typeof b.prompt === "string") next.prompt = b.prompt.slice(0, 600);
        await env.IMGS.put("cfg:site", JSON.stringify(next));
        CFG = next; CFG_AT = Date.now();
        await logErr(env, { k: "admin", m: "settings changed", u: u.uid }).catch(() => {});
        return json(req, { ok: true });
      }
      if (url.pathname === "/admin/stats" && req.method === "GET") {
        if (!admin) return json(req, { error: "forbidden" }, 403);
        const out = [];
        for (let i = 0; i < 6; i++) {
          const d = new Date(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - i);
          const m = d.toISOString().slice(0, 7);
          let s = null; try { s = JSON.parse((await env.IMGS.get("stats:" + m)) || "null"); } catch (e) { s = null; }
          if (s) out.push({ month: m, ...s });
        }
        const days = [];
        for (let i = 0; i < 14; i++) {
          const d = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10);
          let v = null; try { v = JSON.parse((await env.IMGS.get("visits:" + d)) || "null"); } catch (e) { v = null; }
          days.push({ day: d, ...(v || { n: 0 }) });
        }
        return json(req, { months: out, days });
      }
      if (url.pathname === "/admin/grant" && req.method === "POST") {
        if (!admin) return json(req, { error: "forbidden" }, 403);
        const { uid, credits, plan, months } = await req.json();
        if (plan !== undefined) {
          // Gift a plan: its monthly stories at once, the plan name shown until giftUntil.
          if (!/^[A-Za-z0-9]{10,40}$/.test(uid || "") || !["starter", "family", "free"].includes(plan)) return json(req, { error: "input" }, 400);
          const d = await fs(env, `/users/${uid}`);
          if (!d || !d.fields) return json(req, { error: "user" }, 404);
          const a = unval(d.fields);
          if (a.sub && a.plan !== "free") return json(req, { error: "paying" }, 409); // a real Stripe subscription: leave it alone
          if (plan === "free") { await update(env, uid, { plan: "free", gift: false, giftUntil: 0 }); return json(req, { ok: true }); }
          const m = Math.min(12, Math.max(1, parseInt(months, 10) || 1));
          await addCredits(env, uid, (await plans(env))[plan].credits * m, { plan, gift: true, giftUntil: Date.now() + m * 30 * 864e5 });
          return json(req, { ok: true });
        }
        const n = parseInt(credits, 10);
        if (!/^[A-Za-z0-9]{10,40}$/.test(uid || "") || !(n >= -50 && n <= 50)) return json(req, { error: "input" }, 400);
        await addCredits(env, uid, n, {});
        return json(req, { ok: true });
      }
      return json(req, { error: "not found" }, 404);
    } catch (e) {
      console.error("storyme error", url.pathname, e && e.message);
      ctx.waitUntil(logErr(env, { k: "server", m: url.pathname + " " + String(e && e.message) }));
      return json(req, { error: "server", where: String((e && e.message) || "").split(" ")[0] }, 500);
    }
  },
};
