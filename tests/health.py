#!/usr/bin/env python3
"""StoryMe AI – daily health check of the LIVE site (storyme.alfares-apps.de).

Checks what a real customer needs, on the real site, without logging in or paying:
pages and links in AR/DE/EN, legal pages, sitemap, the picture/story server, prices,
image sizes, secret files closed, no secrets in public code, phone + computer with no
JavaScript errors, the discount bar, the install/update code.

Result: tests/out/health.md (also shown on the GitHub run page). Exit code 1 if
anything is broken, so GitHub e-mails the owner.

Run:  python3 tests/health.py   (needs: pip install playwright && playwright install chromium)
"""
import json, os, re, sys, time, urllib.request, urllib.error

SITE = "https://storyme.alfares-apps.de"
API = "https://storyme-img.storyme-ai.workers.dev"
LANGS = ["ar", "de", "en"]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "out")
os.makedirs(OUT, exist_ok=True)
ROWS = []  # (ok, area, check, detail)


def add(ok, area, check, detail=""):
    ROWS.append((bool(ok), area, check, detail))
    print(("✅" if ok else "❌"), area, "–", check, "–", detail, flush=True)


def get(url, headers=None, timeout=25, tries=4):
    """One request. A network hiccup or a server error (0, 429, 5xx, a short 404 during a deploy) is asked again
    after a pause: only a fault that stays is reported, so the owner gets no false alarm."""
    for i in range(tries):
        r = get_once(url, headers, timeout)
        if r[0] not in (0, 429) and r[0] < 500 and not (r[0] == 404 and url.startswith(SITE) and "." in url.rsplit("/", 1)[-1] and i < 1):
            break
        if i < tries - 1:
            time.sleep(5 * (i + 1))
    return r


def get_once(url, headers=None, timeout=25):
    req = urllib.request.Request(url, headers={"User-Agent": "StoryMe-health/1.0", **(headers or {})})
    t0 = time.time()
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, r.read(), round((time.time() - t0) * 1000), dict(r.headers)
    except urllib.error.HTTPError as e:
        return e.code, e.read(), round((time.time() - t0) * 1000), dict(e.headers)
    except Exception as e:
        return 0, str(e).encode(), round((time.time() - t0) * 1000), {}


def pages():
    paths = ["/", "/impressum.html", "/datenschutz.html", "/agb.html", "/sitemap.xml", "/robots.txt",
             "/manifest.webmanifest", "/sw.js", "/icon.svg"]
    for l in LANGS:
        paths += [f"/{l}/", f"/{l}/about.html", f"/{l}/contact.html", f"/{l}/blog/",
                  f"/{l}/blog/child-hero.html", f"/{l}/blog/bedtime-tips.html"]
    slow = []
    for p in paths:
        s, body, ms, _ = get(SITE + p + ("?h=%d" % time.time() if p.endswith("/") else ""))
        if s != 200:
            add(False, "Pages", f"{p} opens", f"status {s}")
        elif ms > 4000:
            slow.append(f"{p} {ms}ms")
    add(not slow, "Speed", "all pages answer in under 4 s", ", ".join(slow) or f"{len(paths)} pages")
    add(all(r[0] for r in ROWS if r[1] == "Pages"), "Pages", f"all {len(paths)} pages and legal pages open", "")
    # sitemap links all work
    s, body, _, _ = get(SITE + "/sitemap.xml")
    locs = re.findall(r"<loc>([^<]+)</loc>", body.decode("utf-8", "ignore"))
    bad = [(u, st) for u, st in ((u, get(u)[0]) for u in locs) if st != 200]
    add(locs and not bad, "Links", f"sitemap: {len(locs)} links work", ", ".join(f"{u} (status {st})" for u, st in bad[:5]))


def app_page():
    for l in LANGS:
        s, body, _, _ = get(f"{SITE}/{l}/?h={time.time()}")
        h = body.decode("utf-8", "ignore")
        m = re.search(r"/assets/app\.js\?v=([a-z0-9]+)", h)
        add(m is not None, "App", f"{l}: app version tag present", m.group(1) if m else "missing")
        add(f'lang="{l}"' in h, "Texts", f"{l}: page language is {l}", "")
        if l == "ar":
            add('dir="rtl"' in h, "Design", "ar: right-to-left", "")
        add("Ihmeplatz" not in h and "30449" not in h, "Privacy", f"{l}: no personal address on the page", "")
        add("Content-Security-Policy" in h, "Security", f"{l}: security policy (CSP) present", "")
        if m:
            s2, js, _, _ = get(f"{SITE}/assets/app.js?v={m.group(1)}")
            js = js.decode("utf-8", "ignore")
            add(s2 == 200 and len(js) > 50000, "App", f"{l}: app code loads", f"{len(js)//1024} KB")
            secrets = [k for k, rx in {"sk_live": r"sk_live_[0-9a-zA-Z]{6}", "sk_test": r"sk_test_[0-9a-zA-Z]{6}", "whsec": r"whsec_[0-9A-Za-z]{6}",
                                       "service_role": r"service_role", "private key": r"BEGIN PRIVATE KEY", "github token": r"ghp_[0-9A-Za-z]{10}"}.items() if re.search(rx, js)]
            add(not secrets, "Security", f"{l}: no secret keys in public code", ", ".join(s + "_****" for s in secrets))
            add("sm_upd" in js, "App", f"{l}: auto-update code present", "")


def closed_files():
    for p in ["/.env", "/.git/config", "/config.json", "/backup.zip", "/worker/.dev.vars", "/.netlify"]:
        s = get(SITE + p)[0]
        add(s in (403, 404), "Security", f"secret file {p} is closed", f"status {s}")


def voices():
    """The storyteller recordings of the example stories are there."""
    s, body, _, _ = get(SITE + "/voice/times.json")
    names = sorted(json.loads(body)) if s == 200 else []
    bad = [n for n in names[::5] if get(f"{SITE}/voice/{n}.mp3")[0] != 200]
    add(len(names) >= 45 and not bad, "Voice", f"storyteller recordings open ({len(names)} pages)", ", ".join(bad[:3]))


def server():
    s, body, ms, _ = get(API + "/health", {"Origin": SITE})
    add(s == 200, "Server", "picture/story server answers", f"{s} · {ms} ms")
    s, body, ms, _ = get(API + "/config", {"Origin": SITE})
    try:
        c = json.loads(body)
        pl = c.get("plans") or {}
        ok = all(k in pl and pl[k].get("amount", 0) >= 50 for k in ("starter", "family", "single"))
        add(s == 200 and ok, "Payments", "prices are set", " · ".join(f"{k} {pl[k]['amount']/100:.2f} €" for k in pl if "amount" in pl[k]))
    except Exception as e:
        add(False, "Payments", "prices readable", f"status {s} {str(e)[:60]}")
    # a story server call without a ticket must be refused (protection works)
    req = urllib.request.Request(API + "/text", data=b"{}", method="POST", headers={"Origin": SITE, "Content-Type": "application/json"})
    try:
        urllib.request.urlopen(req, timeout=20); st = 200
    except urllib.error.HTTPError as e:
        st = e.code
    except Exception:
        st = 0
    add(st in (402, 403), "Security", "story server refuses calls without a ticket", f"status {st}")
    # admin endpoints refuse anonymous visitors
    st = get(API + "/admin/stats", {"Origin": SITE})[0]
    add(st in (401, 403), "Security", "admin data is closed to visitors", f"status {st}")
    # a foreign website may not use the server
    st = get(API + "/?s=1&p=test%20picture%20please", {"Referer": "https://evil.example/"})[0]
    add(st == 403, "Security", "other websites cannot use the picture server", f"status {st}")


def browser():
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        add(False, "Browser", "playwright installed", "pip install playwright"); return
    with sync_playwright() as p:
        b = p.chromium.launch()
        for dev, opts in [("phone", p.devices["Pixel 7"]), ("computer", {"viewport": {"width": 1280, "height": 800}})]:
            o = dict(opts); o.pop("default_browser_type", None)
            for l in LANGS:
                ctx = b.new_context(**o); pg = ctx.new_page(); errs = []
                pg.on("pageerror", lambda e: errs.append(str(e)[:120]))
                pg.goto(f"{SITE}/{l}/#home", wait_until="load", timeout=45000); pg.wait_for_timeout(4000)
                for v in ["create", "library", "kids", "explore", "pricing", "home"]:
                    pg.evaluate(f"location.hash='{v}'"); pg.wait_for_timeout(700)
                over = pg.evaluate("document.documentElement.scrollWidth>innerWidth+2")
                imgs = pg.evaluate("""performance.getEntriesByType('resource').filter(e=>/\\.(webp|jpg|png)/.test(e.name)).map(e=>[e.name.split('/').pop().split('?')[0],Math.round((e.transferSize||e.encodedBodySize)/1024),Math.round(e.duration)])""")
                big = [f"{n} {kb}KB" for n, kb, ms in imgs if kb > 150]
                bar = pg.evaluate("(()=>{const b=document.getElementById('promoBar');return b?!b.hidden:null})()")
                add(not errs, "App", f"{dev} {l}: no JavaScript errors", "; ".join(errs[:2]))
                add(not over, "Mobile" if dev == "phone" else "Design", f"{dev} {l}: nothing sticks out sideways", "")
                add(not big, "Speed", f"{dev} {l}: pictures small ({len(imgs)} pictures)", ", ".join(big[:3]))
                if time.time() < time.mktime((2027, 1, 18, 0, 0, 0, 0, 0, -1)):
                    add(bar is True, "Payments", f"{dev} {l}: discount bar STORY20 shows", str(bar))
                ctx.close()
        b.close()


def main():
    for fn in (pages, app_page, closed_files, voices, server, browser):
        try: fn()
        except Exception as e: add(False, fn.__name__, "check ran", str(e)[:160])
    bad = [r for r in ROWS if not r[0]]
    areas = {}
    for ok, a, *_ in ROWS:
        areas.setdefault(a, [0, 0]); areas[a][0 if ok else 1] += 1
    lines = [f"# StoryMe health check – {time.strftime('%Y-%m-%d %H:%M UTC', time.gmtime())}", "",
             ("## ✅ Everything works for customers" if not bad else f"## ❌ Needs fixing: {len(bad)} problem(s)"), "",
             f"**{len(ROWS) - len(bad)} of {len(ROWS)} checks passed**", "", "| area | passed | failed |", "|---|---|---|"]
    lines += [f"| {a} | {v[0]} | {v[1]} |" for a, v in sorted(areas.items())]
    if bad:
        lines += ["", "### Problems", ""] + [f"- ❌ **{a}** – {c}: {d}" for _, a, c, d in bad]
    lines += ["", "<details><summary>All checks</summary>", "", "| | area | check | detail |", "|---|---|---|---|"]
    lines += [f"| {'✅' if ok else '❌'} | {a} | {c} | {d} |" for ok, a, c, d in ROWS] + ["", "</details>", "",
              "Not checked here (needs a real account or money): sign-up e-mails, a real story with AI pictures, real payment, voices on a real phone."]
    md = "\n".join(lines) + "\n"
    open(os.path.join(OUT, "health.md"), "w", encoding="utf-8").write(md)
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8").write(md)
    print("\n".join(lines[:6]))
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
