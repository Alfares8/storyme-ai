#!/usr/bin/env python3
"""StoryMe AI – automatic end-to-end tests ("like a real parent").

Opens the built site in real browsers (desktop Chrome, Android phone, iPhone/Safari engine),
in Arabic, German and English, and clicks through everything: home, install guide, legal
pages, sign up / sign in / forgot password, child profile, story wizard (normal + letters),
reader (pages, read aloud), PDF download (real file checked), library, pricing, admin.

All outside services are replaced by fakes, so the tests are free, fast and never touch
real accounts, payments or the picture quota.

Run:  python3 tests/e2e.py            (needs: pip install playwright && playwright install)
      python3 tests/e2e.py --quick    (desktop only)
Result: tests/out/report.md, screenshots of failures in tests/out/. Exit code 1 if anything failed.
"""
import functools, http.server, json, os, re, socketserver, sys, threading, time, traceback
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "tests", "out")
os.makedirs(OUT, exist_ok=True)
MOCK = open(os.path.join(ROOT, "tests", "firebase_mock.js"), encoding="utf-8").read()
LIBS = os.environ.get("PDF_LIBS")  # optional local folder with html2canvas/ and jspdf/ (offline runs)
QUICK = "--quick" in sys.argv
LANGS = ["ar", "de", "en"]

# ---------- local web server ----------
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
socketserver.TCPServer.allow_reuse_address = True
srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f"http://127.0.0.1:{srv.server_address[1]}"

# ---------- fake outside services ----------
TEXT = {
    "ar": ["كان يا ما كان، HERO يحب النجوم. قال: «هيا نطير!» ووووش!", "طار HERO إلى القمر وضحك كثيرًا. هل تعرف ماذا وجد هناك؟",
           "وجد HERO صديقًا صغيرًا لطيفًا.", "لعبا معًا حتى المساء.", "ثم عاد HERO إلى البيت سعيدًا."],
    "de": ["Es war einmal HERO. „Los geht's!“, rief HERO. Hui!", "HERO flog zum Mond und lachte. Weißt du, was dort war?",
           "HERO fand einen kleinen Freund.", "Sie spielten bis zum Abend.", "Dann flog HERO glücklich nach Hause."],
    "en": ["Once upon a time there was HERO. “Let's fly!” said HERO. Whoosh!", "HERO flew to the moon and laughed. Can you guess what was there?",
           "HERO found a little friend.", "They played until the evening.", "Then HERO flew home, happy."],
}
LETTERS = {"ar": list("أبتثجحخدذر"), "de": list("ABCDEFGHIJ"), "en": list("ABCDEFGHIJ")}

def story_json(prompt):
    m = re.search(r"Language of ALL story text[^:]*: ([^.\n]+)", prompt); name = m[1] if m else ""
    lang = "ar" if "Arab" in name or "عرب" in name else "de" if "German" in name or "Deutsch" in name else "en"
    n = int((re.search(r"Exactly (\d+) pages", prompt) or [0, 5])[1])
    letters = "teaches letters" in prompt
    # like the real AI: it writes with the everyday names it was given
    names = re.findall(r", called ([^\s.\"\\]+)\.", prompt) or re.findall(r"([^\s;(,]+) is a \d+-year-old", prompt) or ["HERO"]
    use = lambda t: re.sub(r"HERO(\d?)", lambda m: names[int(m[1] or 1) - 1], t)
    pages = []
    for i in range(n):
        two = len(names) > 1
        p = {"text": TEXT[lang][i % 5] + (" HERO2!" if two else ""), "scene": "forest", "time": "day", "mood": "happy", "companion_present": True, "image": "HERO and HERO2 in a forest" if two else "the child in a forest"}
        if letters:
            p["focus"], p["focus_word"] = LETTERS[lang][i], "word"
        pages.append({k: use(v) if isinstance(v, str) else v for k, v in p.items()})
    return {"title": names[0] + " " + {"ar": "والقمر", "de": "und der Mond", "en": "and the Moon"}[lang], "subtitle": "s", "description": "d",
            "moral": "m", "summary": "s", "companion_name": "Bo", "companion_look": "blue", "cover_image": "child and moon", "pages": pages}

SPEECH = """(()=>{window.__said=[];window.__how=[];const V=[{name:'Microsoft Gisela Online (Natural)',lang:'de-DE',voiceURI:'k'},{name:'Microsoft Ana Online (Natural)',lang:'en-US',voiceURI:'k2'},{name:'Microsoft Conrad Online (Natural)',lang:'de-DE',voiceURI:'n'},{name:'Microsoft Hamed Online (Natural)',lang:'ar-SA',voiceURI:'n2'},{name:'Microsoft Andrew Online (Natural)',lang:'en-US',voiceURI:'n3'},{name:'Test Natural Voice',lang:'ar-SA',voiceURI:'a'},{name:'Test Natural Voice DE',lang:'de-DE',voiceURI:'d'},{name:'Test Natural Voice EN',lang:'en-US',voiceURI:'e'},{name:'Other EN',lang:'en-GB',voiceURI:'o'}];
window.SpeechSynthesisUtterance=function(t){this.text=t};
Object.defineProperty(window,'speechSynthesis',{value:{getVoices:()=>V,cancel(){},addEventListener(){},speak(u){__said.push(u.text);__how.push([u.voice&&u.voice.name,u.pitch,u.rate]);setTimeout(()=>{u.onstart&&u.onstart();setTimeout(()=>u.onend&&u.onend(),40)},10)}}});})();"""

PNG = bytes.fromhex("89504e470d0a1a0a0000000d4948445200000001000000010806000000"
                    "1f15c4890000000d49444154789c6360f8cf000000030101007a9e5a2b0000000049454e44ae426082")

class Fakes:
    def __init__(self):
        self.acc, self.calls, self.sent = {}, [], []
        self.shared = []
        self.pic, self.seen = None, {}  # pic(url, how often asked) -> (status, text) to let a picture fail
    def install(self, ctx):
        ctx.add_init_script(SPEECH)
        ctx.route("https://www.gstatic.com/**", lambda r: r.fulfill(status=200, content_type="text/javascript", body=MOCK if "app-compat" in r.request.url else ""))
        ctx.route("https://challenges.cloudflare.com/**", lambda r: r.fulfill(status=200, content_type="text/javascript",
                  body="window.turnstile={render(el,o){setTimeout(()=>o.callback('tok'),50)},reset(){}};"))
        ctx.route("https://storyme-img.storyme-ai.workers.dev/**", self.worker)
        ctx.route("https://storyme-img.storyme-ai.workers.dev/text**", lambda r: (self.sent.append(r.request.post_data or ""), None)[1] or r.fulfill(status=200, content_type="application/json",
                  headers={"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "POST, OPTIONS"},
                  body=json.dumps({"choices": [{"message": {"content": json.dumps(story_json(r.request.post_data or ""))}}]})))
        ctx.route("https://checkout.stripe.test/**", lambda r: r.fulfill(status=200, body="STRIPE"))
        if LIBS:
            ctx.route("https://cdnjs.cloudflare.com/ajax/libs/html2canvas/**", lambda r: r.fulfill(path=os.path.join(LIBS, "html2canvas/dist/html2canvas.min.js"), content_type="text/javascript"))
            ctx.route("https://cdnjs.cloudflare.com/ajax/libs/jspdf/**", lambda r: r.fulfill(path=os.path.join(LIBS, "jspdf/dist/jspdf.umd.min.js"), content_type="text/javascript"))
    def worker(self, route):
        req = route.request; u = req.url; path = u.split("workers.dev")[1].split("?")[0] or "/"
        auth = req.headers.get("authorization", ""); uid = auth.replace("Bearer tok_", "u_") if auth else None
        hdr = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Authorization, Content-Type", "Access-Control-Allow-Methods": "GET, POST, OPTIONS"}
        J = lambda d, s=200: route.fulfill(status=s, content_type="application/json", body=json.dumps(d), headers=hdr)
        if req.method == "OPTIONS": return route.fulfill(status=204, headers=hdr)
        if path == "/" and self.pic:
            self.seen[u] = self.seen.get(u, 0) + 1
            bad = self.pic(u, self.seen[u])
            if bad: return route.fulfill(status=bad[0], content_type="text/plain", body=bad[1], headers=hdr)
        if path == "/": self.calls.append("img"); return route.fulfill(status=200, content_type="image/png", body=PNG, headers=hdr)
        if path == "/log": self.calls.append("log:" + (req.post_data or "")[:200]); return route.fulfill(status=204, headers=hdr)
        self.calls.append(path)
        if path == "/share" and req.method == "GET": return J(json.loads(self.shared[-1])["story"])
        if not uid: return J({"error": "auth"}, 401)
        a = self.acc.setdefault(uid, {"credits": 10, "bonus": 0, "plan": "free", "email": uid[2:], "created": int(time.time() * 1000), "stories": 0})
        if path == "/me":
            return J({**a, "admin": uid == "u_admin@test.de", "pay": True, "ticket": "TK", "human": False, "siteKey": "",
                      "plans": {"starter": {"amount": 499, "credits": 5, "sub": True}, "family": {"amount": 999, "credits": 12, "sub": True}, "single": {"amount": 99, "credits": 1, "sub": False}}})
        if path == "/start":
            if a["credits"] < 1: return J({"error": "credits", "credits": 0}, 402)
            a["credits"] -= 1; a["stories"] += 1; return J({"credits": a["credits"], "ticket": "ST"})
        if path == "/checkout": return J({"url": "https://checkout.stripe.test/" + json.loads(req.post_data)["plan"]})
        if path == "/share": self.shared.append(req.post_data or "{}"); return J({"id": "SHARED1"})
        if path == "/claim": return J({"ok": True})
        if path == "/admin/grant": return J({"ok": True})
        return J({"error": "nf"}, 404)

# ---------- test helpers ----------
RESULTS = []
class Fail(Exception): pass
def check(cond, msg):
    if not cond: raise Fail(msg)

def step(name, dev, lang, page, fn):
    t0 = time.time()
    try:
        fn(); RESULTS.append(("PASS", dev, lang, name, "", round(time.time() - t0, 1))); print("  ✅", name, flush=True)
    except Exception as e:
        shot = f"fail-{dev}-{lang}-{re.sub(r'[^a-z0-9]+', '-', name.lower())}.png"
        try: page.screenshot(path=os.path.join(OUT, shot))
        except Exception: shot = ""
        msg = str(e) if isinstance(e, Fail) else f"{type(e).__name__}: {str(e).splitlines()[0][:200]}"
        RESULTS.append(("FAIL", dev, lang, name, msg + (f" (screenshot {shot})" if shot else ""), round(time.time() - t0, 1))); print("  ❌", name, "–", msg, flush=True)
        try: page.keyboard.press("Escape"); page.evaluate("document.querySelectorAll('#pdfSheet').forEach(e=>e.remove());['#auth','#reader','#dlg','#instSheet'].forEach(s=>{const e=document.querySelector(s);if(e)e.hidden=true})")
        except Exception: pass

def go(page, lang, view):
    page.evaluate(f"location.hash='#{view}'"); page.wait_for_timeout(350)

def no_overflow(page):
    w = page.evaluate("[document.documentElement.scrollWidth, innerWidth]")
    check(w[0] <= w[1] + 2, f"page is wider than the screen ({w[0]} > {w[1]}px) – sideways scrolling")

def pdf_from_sheet(page, expect_pages):
    page.wait_for_selector("#pdfSheet", timeout=60000)
    btns = page.eval_on_selector_all("#pdfSheet [data-x]", "e=>e.map(x=>x.dataset.x)")
    check("save" in btns and "open" in btns and "close" in btns, f"PDF window buttons missing: {btns}")
    with page.expect_download(timeout=20000) as dl:
        page.click("#pdfSheet [data-x=save]")
    path = os.path.join(OUT, "last.pdf"); dl.value.save_as(path)
    data = open(path, "rb").read()
    check(data[:4] == b"%PDF", "downloaded file is not a PDF")
    n = len(re.findall(rb"/Type\s*/Page[^s]", data))
    check(n == expect_pages, f"PDF has {n} pages, expected {expect_pages}")
    page.wait_for_timeout(1600)

# ---------- the user journey ----------
def journey(browser, dev, opts, lang):
    fk = Fakes()
    ctx = browser.new_context(accept_downloads=True, **opts)
    fk.install(ctx)
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("dialog", lambda d: (errors.append("browser popup dialog: " + d.message), d.dismiss()))
    S = lambda name, fn: step(name, dev, lang, page, fn)
    NM, BN = ("ميا", "بن") if lang == "ar" else ("Mia", "Ben")  # the names as they must look in a story of this language

    def home():
        page.goto(f"{BASE}/{lang}/"); page.wait_for_timeout(1500)
        # the start page must not jump while loading (Google: under 0.1 is good); Safari's engine cannot measure it
        if page.evaluate("(window.PerformanceObserver&&PerformanceObserver.supportedEntryTypes||[]).includes('layout-shift')"):
            j = page.evaluate("""new Promise(r=>{let c=0,w=[];new PerformanceObserver(l=>l.getEntries().forEach(e=>{if(!e.hadRecentInput){c+=e.value;w.push(e.value.toFixed(3)+' '+e.sources.slice(0,3).map(s=>s.node&&(s.node.id||s.node.className||s.node.nodeName)).join('|'))}})).observe({type:'layout-shift',buffered:true});setTimeout(()=>r([c,w]),400)})""")
            check(j[0] < 0.1, f"start page jumps while loading: {j[0]:.2f} {j[1][:4]}")
        check(page.evaluate("document.documentElement.lang") == lang, "wrong html lang")
        check(page.evaluate("document.documentElement.dir") == ("rtl" if lang == "ar" else "ltr"), "wrong text direction")
        check(page.is_visible("h1"), "no headline")
        no_overflow(page)
        for v in ["create", "library", "kids", "explore", "pricing"]:
            go(page, lang, v); no_overflow(page)
        go(page, lang, "home")
        check(not errors, f"JavaScript errors: {errors[:3]}")
    S("home page + all sections", home)

    def install():
        page.click("#instBtn"); page.wait_for_timeout(300)
        check(page.is_visible("#instSheet"), "install guide did not open")
        check(len(page.query_selector_all("#instSteps li")) >= 1, "install guide has no steps")
        page.click("#instX"); page.wait_for_timeout(200)
        check(page.is_hidden("#instSheet"), "install guide did not close")
    S("install-app guide", install)

    def legal():
        for f in ["impressum", "agb", "datenschutz"]:
            r = page.request.get(f"{BASE}/{f}.html"); check(r.ok, f"{f}.html not found")
    S("legal pages", legal)

    def signup():
        page.goto(f"{BASE}/{lang}/#home"); page.wait_for_timeout(1200)
        page.click("#accBtn"); page.wait_for_timeout(300); check(page.is_visible("#auth"), "sign-in window did not open")
        page.click("[data-m=up]"); page.fill("#aEmail", "mum@test.de"); page.fill("#aPw", "abcdefg1"); page.click("#authGo"); page.wait_for_timeout(1500)
        go(page, lang, "account")
        check("mum@test.de" in page.inner_text("#accEmail"), "account page does not show the email")
        check(page.is_visible("#accExport"), "no 'download my data' button")
        with page.expect_download(timeout=10000) as dl: page.click("#accExport")
        check(dl.value.suggested_filename == "storyme-data.json", "data download has a wrong name")
        check(any(s.startswith("verify:") for s in page.evaluate("__sent")), "no confirmation email was sent")
        page.click("#accOut"); page.wait_for_timeout(600)
        page.click("#accBtn"); page.click("[data-m=in]"); page.fill("#aEmail", "mum@test.de"); page.fill("#aPw", "wrongpass1"); page.click("#authGo"); page.wait_for_timeout(600)
        check(page.inner_text("#authMsg").strip() != "", "wrong password shows no message")
        page.click("#authForgot"); page.wait_for_timeout(300)
        page.fill("#aEmail", "mum@test.de"); page.click("#authGo"); page.wait_for_timeout(800)
        check(any(s.startswith("reset:mum@test.de") for s in page.evaluate("__sent")), "forgot password did not send an email")
        if page.is_hidden("#auth"): page.click("#accBtn")
        elif page.is_visible("#authBackIn"): page.click("#authBackIn")
        page.click("[data-m=in]"); page.fill("#aEmail", "mum@test.de"); page.fill("#aPw", "abcdefg1"); page.click("#authGo"); page.wait_for_timeout(1200)
        check(page.is_hidden("#auth"), "could not sign in again")
    S("sign up, sign out, wrong password, forgot password, sign in", signup)

    def kid():
        # Boy or girl first: then the form opens with the options that fit.
        go(page, lang, "kids")
        check(page.is_visible("#gPick") and page.is_hidden("#kName"), "boy/girl choice is not shown first")
        page.click(".gbtn.boy"); page.wait_for_timeout(200)
        boy_hair = page.eval_on_selector_all("#kHair option", "o=>o.map(x=>x.value)")
        check(page.eval_on_selector("#kGender", "e=>e.value") == "boy" and "braids" not in boy_hair, "boy page has wrong options")
        page.click("#gChange"); page.click(".gbtn.girl"); page.wait_for_timeout(200)
        girl_hair = page.eval_on_selector_all("#kHair option", "o=>o.map(x=>x.value)")
        check(page.eval_on_selector("#kGender", "e=>e.value") == "girl" and "braids" in girl_hair, "girl page has wrong options")
        check("scarf" not in boy_hair + girl_hair, "headscarf option is still there")
        page.click("#likeIdeas .chip"); check(page.input_value("#kLikes") != "", "hobby idea button does not fill the field")
        page.fill("#kName", "Mia"); page.click("#kidForm button[type=submit]"); page.wait_for_timeout(500)
        check("Mia" in page.inner_text("#kidList"), "child was not saved")
    S("add a child", kid)

    def make(cat=None, pages=5, name_fix=False):
        go(page, lang, "create"); page.click("#wiz [data-k]"); page.click("#wNext"); page.wait_for_timeout(200)
        if cat: page.click(f'#wiz [data-c="{cat}"]')
        page.click("#wNext"); page.click("#wNext"); page.click(f'#wiz [data-l="{lang}"]'); page.click(f'#wiz [data-n="{pages}"]')
        check(page.input_value("#wName") == NM, f"the name is not offered in the letters of the story: {page.input_value('#wName')}")
        if name_fix:
            # a parent types the name in the wrong letters: the right spelling is offered, the step stays open
            page.fill("#wName", "Mia"); page.click("#wNext"); page.wait_for_timeout(250)
            check(page.is_visible("#wName") and page.input_value("#wName") == NM, "a Latin name in an Arabic story was not corrected")
        page.click("#wNext"); page.wait_for_timeout(200); page.click("#wNext")
        page.wait_for_selector("#gRead", timeout=30000)

    def story():
        make(name_fix=lang == "ar"); check(page.is_visible("#wiz [data-dl]"), "no PDF button after the story was made")
        page.click("#wiz [data-dl]"); pdf_from_sheet(page, 7)
    S("create a story + PDF from the finished screen", story)

    def reader():
        page.click("#gRead"); page.wait_for_timeout(800); check(page.is_visible("#reader"), "reader did not open")
        page.click("#rNext"); page.wait_for_timeout(500); check("1" in page.inner_text("#rNum"), "next page did not work")
        # every page: the text starts below the picture (iPhone Safari once let the picture cover the first lines)
        lap = page.evaluate("""[...document.querySelectorAll('#pages .pg')].map((pg,i)=>{const a=pg.querySelector('.ai'),t=pg.querySelector('.tx');if(!a||!t)return null;const r=a.getBoundingClientRect(),q=t.getBoundingClientRect();if(r.width>q.width*0.95&&q.top<r.bottom-2&&q.left<r.right-2&&q.right>r.left+2)return i+': text '+Math.round(r.bottom-q.top)+'px under picture';if(r.height<r.width*0.9)return i+': picture not square '+Math.round(r.width)+'x'+Math.round(r.height);return null}).filter(Boolean)""")
        check(not lap, f"reader layout: {lap[:3]}")
        txt = page.inner_text("#pages .pg:nth-child(2) .tx"); check("HERO" not in txt and NM in txt, f"child name not filled in: {txt[:60]}")
        page.click("#rListen")
        # wait for the highlight instead of a fixed 150 ms: slow CI machines (2 cores, iPhone engine) can be later than that
        try: page.wait_for_selector("#pages .tx .say", timeout=5000); lit = True
        except Exception: lit = False
        check(lit, "read aloud: no sentence highlighted")
        page.wait_for_timeout(700); said = page.evaluate("__said"); check(len(said) >= 2, "read aloud did not speak")
        how = page.evaluate("__how"); want = {"ar": "Hamed", "de": "Conrad", "en": "Andrew"}[lang]
        check(all(want in (h[0] or "") for h in how), f"not the storyteller voice: {how[:2]}")
        check(all(0.9 <= h[1] <= 1.15 and 0.8 <= h[2] <= 0.95 for h in how), f"storyteller not calm: {how[:3]}")
        page.click("#rListen"); page.wait_for_timeout(200)
        check(page.evaluate("document.querySelectorAll('#pages .tx[data-plain]').length") == 0, "text not restored after stop")
        page.click("#rPdf"); pdf_from_sheet(page, 7)
        page.click("#rClose"); page.wait_for_timeout(300)
    S("reader: pages, read aloud, PDF", reader)

    def private():
        check(fk.sent, "no story request seen")
        leak = [b for b in fk.sent if re.search(r"\bMia\b|ميا", b)]
        check(not leak, f"the child's name was sent to the AI in {len(leak)} of {len(fk.sent)} requests")
        bare = [b for b in fk.sent if "HERO" in b or "${" in b or "undefined" in b]
        check(not bare, f"a bare placeholder was sent instead of an everyday name: {bare[0][:120] if bare else ''}")
    S("the child's name is never sent to the AI", private)

    def example():
        # example stories: recorded storyteller first in the list, the sentence lights up (or the device voice steps in)
        go(page, lang, "explore"); page.locator("#exGrid [data-read]").first.click(); page.wait_for_timeout(700)
        check(page.eval_on_selector("#rVoice", "e=>e.value") == "rec", "recorded storyteller is not chosen")
        page.click("#rListen")
        try: page.wait_for_selector("#pages .tx .say", timeout=6000)
        except Exception: check(False, "example story: no sentence highlighted")
        page.wait_for_timeout(600); page.click("#rListen"); page.wait_for_timeout(200)
        check(page.evaluate("document.querySelectorAll('#pages .tx[data-plain]').length") == 0, "example: text not restored after stop")
        page.click("#rClose"); page.wait_for_timeout(200)
        check(not errors, f"JavaScript errors: {errors[:3]}")
    S("example story read by the storyteller", example)

    def letters():
        make("letters", 5); page.click("#gRead"); page.wait_for_timeout(800)
        cards = page.eval_on_selector_all("#pages span[lang]", "e=>e.map(x=>x.textContent)")
        check(len(cards) >= 5 and cards[0].startswith(LETTERS[lang][0]), f"letter cards missing/wrong: {cards[:3]}")
        line = page.text_content("#pages .pg:nth-child(2) .tx"); check({"ar": " مثل ", "de": " wie ", "en": " is for "}[lang] in line, f"the letters are not named in the text: {line[-80:]}")
        page.click("#rClose"); page.wait_for_timeout(300)
    S("learning-letters story shows the letters", letters)

    def siblings():
        go(page, lang, "kids"); page.click(".gbtn.boy"); page.fill("#kName", "Ben"); page.click("#kidForm button[type=submit]"); page.wait_for_timeout(400)
        go(page, lang, "create"); page.locator("#wiz [data-k]", has_text="Mia").first.click(); page.wait_for_timeout(200)
        check(page.is_visible("#wiz [data-w]"), "no 'siblings or friends' choice")
        page.locator("#wiz [data-w]", has_text="Ben").first.click(); page.wait_for_timeout(150)
        page.click("#wNext"); page.click("#wNext"); page.click("#wNext"); page.click(f'#wiz [data-l="{lang}"]'); page.click('#wiz [data-n="5"]')
        page.click("#wNext"); page.wait_for_timeout(200)
        check(page.inner_text("#wiz").count("+ ") >= 1, "summary does not list the second hero")
        page.click("#wNext"); page.wait_for_selector("#gRead", timeout=30000)
        page.click("#gRead"); page.wait_for_timeout(800)
        txt = page.inner_text("#pages .pg:nth-child(2) .tx")
        check("HERO" not in txt and NM in txt and BN in txt, f"both heroes not in the text: {txt[:80]}")
        src = page.evaluate("decodeURIComponent((document.querySelector('#pages .pg:nth-child(2) img')||{}).dataset?.src||'')")
        check(re.search(r"one \d+-year-old girl.*one \d+-year-old boy", src), f"picture does not describe both children: {src[300:700]}")
        if lang == "ar": check("وجدت " + NM in page.text_content("#pages .pg:nth-child(4) .tx"), "wrong verb for a girl")
        page.click("#rClose"); page.wait_for_timeout(300)
    S("two heroes (siblings) in one story", siblings)

    def library():
        go(page, lang, "library"); n = len(page.query_selector_all("#libGrid [data-read]"))
        check(n >= 3, f"library shows {n} stories, expected 3")
        page.click("#libGrid [data-dl]"); page.wait_for_selector("#pdfSheet", timeout=60000)
        page.click("#pdfSheet [data-x=close]"); page.wait_for_timeout(300)
    S("library + PDF from library", library)

    def share():
        # a phone or browser that allows neither the share menu nor copying: the link is shown in a small window
        go(page, lang, "library"); page.click("#libGrid [data-read]"); page.wait_for_timeout(400)
        page.evaluate("Object.defineProperty(navigator,'share',{value:undefined,configurable:true});Object.defineProperty(navigator,'clipboard',{value:{writeText:()=>Promise.reject(new Error('no'))},configurable:true})")
        page.click("#rShare"); page.wait_for_timeout(900)
        check(page.is_visible("#dlg") and "#s=SHARED1" in page.inner_text("#dlgT"), "share link not shown")
        check(page.evaluate("getSelection().toString()").strip().endswith("#s=SHARED1"), "share link is not marked for copying")
        page.click("#dlgOk"); check(not page.is_visible("#dlg"), "share window does not close")
        body = json.loads(fk.shared[-1])["story"]
        check(len(body.get("pp") or []) == len(body["pages"]) + 1, "the shared story has no picture words")
        page.click("#rClose")
        # the other side: grandma opens the link in her own browser, reloads the page, closes the story
        gm = page.context.new_page(); gm.goto(f"{BASE}/{lang}/#s=shared1abc"); gm.wait_for_timeout(1800)
        try:
            check(gm.is_visible("#reader") and gm.evaluate("location.hash") == "#s=shared1abc", "a shared link does not open the story or loses its address")
            check(gm.evaluate("[...document.querySelectorAll('#pages img[data-src]')].length>3&&[...document.querySelectorAll('#pages img[data-src]')].every(i=>!i.dataset.src.includes('&t='))"), "a shared story has no pictures or carries a ticket")
            check("storyme.alfares-apps.de" in gm.inner_text("#rBrand") and gm.is_visible("#rBrand svg"), "no logo and address on top of the story")
            gm.reload(); gm.wait_for_timeout(1800); check(gm.is_visible("#reader"), "after a reload the shared story is gone")
            gm.click("#rClose"); check(gm.evaluate("location.hash") == "#home", "address after closing a shared story")
        finally: gm.close()
    S("share a story", share)

    def pictures():
        # new pictures for a story ("redraw"), while the server misbehaves in three ways
        def open_story(rule):
            fk.pic, fk.seen = rule, {}
            go(page, lang, "library"); page.evaluate("sessionStorage.removeItem('sm_out')")
            page.click("#libGrid [data-rd]"); page.wait_for_timeout(300); page.click("#libGrid [data-read]"); page.wait_for_timeout(300)
        n_ok = "document.querySelectorAll('#pages img[data-src].ok').length"; n_all = "document.querySelectorAll('#pages img[data-src]').length"
        paused = "+sessionStorage.getItem('sm_out')>Date.now()"
        open_story(lambda u, n: (429, "busy: 3040: Capacity temporarily exceeded") if n <= 2 else None)
        try: page.wait_for_function(f"{n_all}>3&&{n_ok}=={n_all}", timeout=20000)
        except Exception: check(False, f"busy server: only {page.evaluate(n_ok)} of {page.evaluate(n_all)} pictures came")
        check(not page.evaluate(paused), "busy server: all pictures were stopped")
        src1 = page.evaluate("[...document.querySelectorAll('#pages img[data-src]')].map(i=>i.dataset.src).join()")
        page.click("#rClose"); page.click("#libGrid [data-read]"); page.wait_for_timeout(400)
        check(src1 == page.evaluate("[...document.querySelectorAll('#pages img[data-src]')].map(i=>i.dataset.src).join()"), "the address of a picture changed")
        page.click("#rClose")
        first = []
        open_story(lambda u, n: (402, "ticket") if (first or first.append(u) or first) and u == first[0] else None)
        try: page.wait_for_function(f"{n_ok}>={n_all}-2&&{n_all}>3", timeout=15000)
        except Exception: check(False, "one picture without a ticket stopped the others")
        check(not page.evaluate(paused) and not page.inner_text("#picNote").strip(), "one picture without a ticket: wrong message")
        page.click("#rClose")
        open_story(lambda u, n: (429, "limit"))
        page.wait_for_timeout(1500); check(page.evaluate(paused) and page.inner_text("#picNote").strip() != "", "daily limit: no message")
        page.click("#rClose"); fk.pic = None; page.evaluate("sessionStorage.removeItem('sm_out')")
    S("pictures: busy server, one missing picture, daily limit", pictures)

    def pricing():
        go(page, lang, "pricing"); page.click("[data-buy=single]"); page.wait_for_timeout(300)
        check("checkout.stripe" not in page.url, "payment started without accepting the terms")
        page.check("#payConsent"); page.click("[data-buy=single]"); page.wait_for_timeout(1500)
        check("checkout.stripe.test/single" in page.url, f"did not go to payment page: {page.url}")
    S("pricing: terms required, then payment page", pricing)

    if lang == "ar" or dev == "desktop":
        def admin():
            page.goto(f"{BASE}/{lang}/#home"); page.wait_for_timeout(1200)
            if page.evaluate("!!document.querySelector('#accOut') && document.querySelector('#accOut').offsetParent"):
                page.click("#accOut")
            go(page, lang, "account"); page.wait_for_timeout(300)
            if page.is_hidden("#auth"): page.click("#accBtn")
            page.click("#authGoogle"); page.wait_for_timeout(1500)
            page.evaluate("__acc={'u_mum':{'email':'mum@test.de','credits':3,'plan':'free','created':Date.now(),'stories':2}};__logs=[{k:'pic',m:'test',at:Date.now(),ua:'iPhone'}]")
            go(page, lang, "account"); page.wait_for_timeout(500)
            check(page.is_visible("#accAdmin"), "admin link not shown for the admin")
            page.click("#accAdmin"); page.wait_for_timeout(1200)
            check("mum@test.de" in page.inner_text("#admUsers"), "admin user list empty")
            check(page.query_selector("[data-gift]") is not None, "gift-a-plan menu missing")
            check("pic" in page.inner_text("#admLogs"), "problem list not shown")
        S("admin page (users, gifts, problems)", admin)

    if errors:
        RESULTS.append(("FAIL", dev, lang, "no JavaScript errors during the whole visit", "; ".join(errors[:3]), 0))
    else:
        RESULTS.append(("PASS", dev, lang, "no JavaScript errors during the whole visit", "", 0))
    ctx.close()

def main():
    with sync_playwright() as p:
        chrome = p.chromium.launch()
        try:
            safari = p.webkit.launch(); safari_name = "iphone-safari"
        except Exception:
            safari = chrome; safari_name = "iphone"
        iphone = dict(p.devices["iPhone 13"]); android = dict(p.devices["Pixel 7"])
        if safari is chrome: iphone.pop("default_browser_type", None)
        else: iphone.pop("default_browser_type", None)
        android.pop("default_browser_type", None)
        runs = [("desktop", chrome, {"viewport": {"width": 1280, "height": 800}})]
        if not QUICK:
            runs += [("android", chrome, android), (safari_name, safari, iphone)]
        for dev, br, opts in runs:
            for lang in LANGS:
                print(f"… {dev} / {lang}", flush=True)
                try: journey(br, dev, opts, lang)
                except Exception as e: RESULTS.append(("FAIL", dev, lang, "test run crashed", traceback.format_exc().splitlines()[-1], 0))
        chrome.close()
        if safari is not chrome: safari.close()
    fails = [r for r in RESULTS if r[0] == "FAIL"]
    lines = [f"# StoryMe automatic test – {time.strftime('%Y-%m-%d %H:%M')}", "",
             f"**{len(RESULTS) - len(fails)} passed, {len(fails)} failed**", "", "| | device | lang | check | problem |", "|---|---|---|---|---|"]
    lines += [f"| {'✅' if r[0] == 'PASS' else '❌'} | {r[1]} | {r[2]} | {r[3]} | {r[4]} |" for r in RESULTS]
    open(os.path.join(OUT, "report.md"), "w", encoding="utf-8").write("\n".join(lines) + "\n")
    print("\n".join(lines[:4]))
    for r in fails: print("❌", r[1], r[2], "–", r[3], "–", r[4])
    srv.shutdown()
    sys.exit(1 if fails else 0)

if __name__ == "__main__":
    main()
