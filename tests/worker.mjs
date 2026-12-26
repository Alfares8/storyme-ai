// The server without Cloudflare: fake AI and fake store, so nothing costs anything. Run: node tests/worker.mjs
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { generateKeyPairSync } from "node:crypto";

const src = readFileSync(new URL("../worker/worker.js", import.meta.url), "utf8")
  .replace(/^import (\w+)(?:, \{ init as (\w+) \})? from "@jsquash\/(?:jpeg|webp)[^"]*";$/gm, "const $1=async()=>null,$2=async()=>{};")
  .replace(/^import resize.*$/m, "const resize=async()=>null,initResize=async()=>{};")
  .replace(/^import (\w+) from "[^"]*\.wasm";$/gm, "const $1=null;") + "\nexport {makeTicket,ADMIN_UIDS};";
const file = join(mkdtempSync(join(tmpdir(), "sm-")), "worker.mjs");
writeFileSync(file, src);
globalThis.caches = { default: { match: async () => null, put: async () => {} } };
const { default: worker, makeTicket, ADMIN_UIDS } = await import(file);

let ok = 0, bad = 0;
const eq = (got, want, what) => { if (JSON.stringify(got) === JSON.stringify(want)) ok++; else { bad++; console.log("❌", what, "\n   got ", JSON.stringify(got), "\n   want", JSON.stringify(want)); } };
const pem = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({ type: "pkcs8", format: "pem" });   // made up for this run
function world(answer) {
  const kv = new Map(), asked = [];
  const env = { FB_SA: JSON.stringify({ private_key: pem, client_email: "x@test" }),
    AI: { run: async (model, q) => { asked.push([model, q]); return answer(model, q); } },
    IMGS: { get: async (k) => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v); }, getWithMetadata: async (k) => ({ value: kv.get(k) ?? null }) } };
  const jobs = [], ctx = { waitUntil: (p) => jobs.push(Promise.resolve(p).catch(() => {})) };
  const call = async (path, opt = {}) => { const r = await worker.fetch(new Request("https://w.test" + path, { ...opt, headers: { Origin: "https://storyme.alfares-apps.de", Referer: "https://storyme.alfares-apps.de/", ...(opt.headers || {}) } }), env, ctx); const t = await r.text(); await Promise.all(jobs); return [r.status, t]; };
  const text = (body, t) => call("/text?t=" + encodeURIComponent(t || ""), { method: "POST", body: JSON.stringify(body) });
  return { env, kv, asked, call, text };
}
const said = (r) => { try { return JSON.parse(r[1]).choices[0].message.content; } catch { return r; } };
const LONG = "A long enough page text about a rabbit and a carrot.";

// ---- story text ----
let w = world(() => ({ response: LONG }));
const mum = await makeTicket(w.env, { u: "mum", at: Date.now() }), owner = await makeTicket(w.env, { u: ADMIN_UIDS[0], at: Date.now() });
eq((await w.text({ system: "s", user: "u", task: "page" }))[0], 402, "no ticket, no text");
eq((await w.call("/text?t=" + mum, { method: "POST", body: "{}", headers: { Origin: "https://evil.example" } }))[0], 403, "another website may not use the AI");
eq(said(await w.text({ system: "s", user: "u", task: "page" }, mum)), LONG, "a page is written");
await w.text({ system: "s", user: "u", task: "page", model: "@cf/openai/gpt-oss-120b" }, mum);
eq(w.asked.some((a) => a[0].includes("gpt-oss")), false, "a parent cannot choose the model");
await w.text({ system: "s", user: "u", task: "page", model: "@cf/openai/gpt-oss-120b" }, owner);
eq(w.asked.at(-1)[0], "@cf/openai/gpt-oss-120b", "the owner can try a model");
await w.text({ system: "s", user: "u", task: "page", model: "@cf/some/unknown" }, owner);
eq(w.asked.at(-1)[0] === "@cf/some/unknown", false, "only models from the list");

w = world((m) => { if (/gemma/.test(m)) throw new Error("5028: This model has been deprecated"); return { choices: [{ message: { content: LONG } }] }; });
eq(said(await w.text({ system: "s", user: "u", task: "page" }, mum)), LONG, "a retired model: the next one writes");
eq(w.asked.map((a) => /gemma/.test(a[0])), [true, false], "and only one more is asked");
w = world((m) => (/gemma/.test(m) ? new Promise(() => {}) : { response: LONG }));
const t0 = Date.now();
eq([said(await w.text({ system: "s", user: "u", task: "page" }, mum)), Date.now() - t0 < 13000], [LONG, true], "a page writer that hangs is left after 9 seconds");
const g = w.asked.find((a) => a[0].includes("gemma"))[1];
eq([g.chat_template_kwargs, g.max_completion_tokens > 0, "max_tokens" in g], [{ enable_thinking: false }, true, false], "the newer model does not think aloud");

const PLAN = JSON.stringify({ title: "T", pages: [{ text: "a" }] });
let n = 0;
w = world(() => (++n === 1 ? { response: '{"title":"T","pages":[]}' } : { response: "```json\n" + PLAN + "\n```" }));
eq(said(await w.text({ system: "s", user: "u", stream: true }, mum)), PLAN, "plan: an unusable answer is skipped, only clean JSON is sent");
w = world(() => ({ response: { title: "T", pages: [{ text: "a" }] } }));
eq(said(await w.text({ system: "s", user: "u", stream: true }, mum)), PLAN, "plan: an answer that is already an object");

// ---- pictures ----
const PIC = "/?s=7&p=" + encodeURIComponent("a rabbit in a garden");
const jpg = Buffer.from([255, 216, 255, 224, 1, 2, 3, 4]).toString("base64");
w = world(() => ({ image: jpg }));
eq((await w.call(PIC))[0], 402, "a new picture needs a ticket");
eq((await w.call(PIC + "&t=" + mum))[0], 200, "with a ticket it is painted");
eq((await w.call(PIC))[0], 200, "a painted picture stays visible without a ticket");
eq(w.asked.length, 1, "and is painted only once");
const old = await makeTicket(w.env, { u: "mum", at: Date.now() - 72 * 36e5 });
eq((await w.call(PIC.replace("rabbit", "fox") + "&t=" + old))[0], 402, "an old story ticket paints nothing new");
eq((await w.call(PIC + "&t=" + old))[0], 200, "but shows what is there");
w = world(() => { throw new Error("4006: you have used up your daily free allocation of 10,000 neurons"); });
const lim = await w.call(PIC + "&t=" + mum);
eq([lim[0], /^limit|4006|daily free/i.test(lim[1])], [429, true], "used-up day: the site can recognise it");

// ---- copies of the pictures in the browser (sw.js) ----
{
  const store = new Map(), net = [], on = {};
  const cache = { match: async (k) => store.get(k), put: async (k, v) => { store.set(k, v); }, keys: async () => [...store.keys()], delete: async (k) => store.delete(k), addAll: async () => {} };
  const self = { addEventListener: (n, f) => { on[n] = f; }, skipWaiting() {}, clients: { claim() {} } };
  new Function("self", "caches", "fetch", "location", readFileSync(new URL("../sw.js", import.meta.url), "utf8"))(self, { open: async () => cache, match: cache.match, keys: async () => [], delete: async () => true },
    async (u, o) => { net.push([String(u), o && o.mode]); return new Response("pic", { status: /fox/.test(u) ? 402 : 200 }); }, { origin: "https://storyme.alfares-apps.de" });
  const ask = async (url) => { let p; on.fetch({ request: { method: "GET", url, mode: "no-cors" }, respondWith: (x) => { p = x; } }); return p; };
  const U = "https://storyme-img.storyme-ai.workers.dev/?s=1&p=rabbit";
  await ask(U + "&t=TICKET"); await ask(U);
  eq([net.length, net[0][1], [...store.keys()].join().includes("TICKET")], [1, "cors", false], "a picture is kept once, readable for the PDF and without the ticket in its name");
  eq((await ask(U.replace("rabbit", "fox"))).status + " " + store.size, "402 1", "a missing picture is not kept");
}

console.log(`${bad ? "❌" : "✅"} server: ${ok} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
