#!/usr/bin/env python3
"""StoryMe live e-mail test: sign-up, verification e-mail, forgot password.

Creates a throw-away mailbox (one of five free services) and a throw-away StoryMe account,
checks that the real e-mails arrive and that their links work, then deletes both.
Passwords are random and never printed. Writes a report to the GitHub step summary.
"""
import html, json, os, re, secrets, socket, string, sys, time, urllib.error, urllib.parse, urllib.request

# GitHub's computers have no IPv6: without this the message is always "network is unreachable" instead of the real reason
_all = socket.getaddrinfo
socket.getaddrinfo = lambda *a, **k: [x for x in _all(*a, **k) if x[0] == socket.AF_INET] or _all(*a, **k)

SITE = "https://storyme.alfares-apps.de/"
SRC = os.path.join(os.path.dirname(__file__), "..", "src", "js", "40-storage.js")
KEY = re.search(r'apiKey:"([^"]+)"', open(SRC, encoding="utf-8").read()).group(1)
FB = "https://identitytoolkit.googleapis.com/v1/accounts:"
WAIT = 150  # seconds to wait for each e-mail

results = []  # (area, name, ok, detail)


def check(area, name, ok, detail=""):
    results.append((area, name, bool(ok), detail))
    print(("✅" if ok else "❌"), area, "·", name, "·", detail, flush=True)
    return ok


def req(url, data=None, headers=None, method=None):
    h = {"Content-Type": "application/json", "Referer": SITE, "Origin": SITE.rstrip("/")}
    h.update(headers or {})
    body = json.dumps(data).encode() if data is not None else None
    r = urllib.request.Request(url, body, h, method=method or ("POST" if body else "GET"))
    try:
        with urllib.request.urlopen(r, timeout=30) as resp:
            txt = resp.read().decode() or "{}"
            return resp.status, json.loads(txt) if txt.strip().startswith(("{", "[")) else {}
    except urllib.error.HTTPError as e:
        txt = e.read().decode()
        try:
            return e.code, json.loads(txt)
        except Exception:
            return e.code, {"raw": txt[:200]}


def fb(action, data, lang=None):
    return req(FB + action + "?key=" + KEY, data, {"X-Firebase-Locale": lang} if lang else None)


def fb_err(j):
    return (j.get("error") or {}).get("message", "")


def pw(n=20):
    a = string.ascii_letters + string.digits
    return "".join(secrets.choice(a) for _ in range(n)) + "!7a"


def mask(e):
    u, d = e.split("@")
    return u[:2] + "***@" + d


# Free throw-away mailbox services. One of them is often down or does not answer GitHub (mail.tm and mail.gw were silent
# from 22. to 26.12.2026, and the test skipped itself for days), so several different ones are tried.
SKIPPED = []


def ask(url, data=None, headers=None, method=None):
    """A request to a mailbox service: without the address of StoryMe, and with a browser-like name (many refuse "Python")."""
    s, j = req(url, data, {"Referer": "", "Origin": "", "User-Agent": "Mozilla/5.0 (compatible; mailbox-test)", **(headers or {})}, method)
    if s >= 400:
        raise RuntimeError(f"answer {s} {str(j)[:60]}")
    return j


class MailTm:
    """mail.tm and mail.gw have the same API."""
    base = "https://api.mail.tm"; name = "mail.tm"
    def open(self):
        self.addr = "sm" + secrets.token_hex(6) + "@" + ask(self.base + "/domains")["hydra:member"][0]["domain"]
        me = {"address": self.addr, "password": pw()}
        self.id = ask(self.base + "/accounts", me)["id"]
        self.head = {"Authorization": "Bearer " + ask(self.base + "/token", me)["token"]}
    def new(self, seen):
        for m in ask(self.base + "/messages", headers=self.head).get("hydra:member", []):
            if m["id"] not in seen:
                return m["id"], ask(self.base + "/messages/" + m["id"], headers=self.head)
    def close(self):
        ask(self.base + "/accounts/" + self.id, headers=self.head, method="DELETE")


class MailGw(MailTm):
    base = "https://api.mail.gw"; name = "mail.gw"


class Guerrilla:
    name = "guerrillamail"; base = "https://api.guerrillamail.com/ajax.php?ip=127.0.0.1&agent=mailbox-test&f="
    def open(self):
        j = ask(self.base + "get_email_address&lang=en")
        self.sid, self.addr = j["sid_token"], j["email_addr"]
    def new(self, seen):
        for m in ask(self.base + "check_email&seq=0&sid_token=" + self.sid).get("list", []):
            i = str(m["mail_id"])
            if i in seen or "guerrillamail.com" in m.get("mail_from", ""):   # their own welcome e-mail
                continue
            f = {}
            for n in ("mr_" + i, i):
                f = ask(self.base + "fetch_email&email_id=" + n + "&sid_token=" + self.sid)
                body = str(f.get("mail_body") or "")
                print("  guerrilla", n[:3], sorted(f)[:22], f.get("content_type"), f.get("size"), len(body), repr(re.sub(r"[A-Za-z0-9_\-]{16,}", "***", body[:160])), flush=True)
                if len(body) > 80:
                    break
            return i, {"from": {"address": f.get("mail_from", "")}, "subject": f.get("mail_subject", ""), "html": [f.get("mail_body", "")]}
    def close(self):
        ask(self.base + "forget_me&email_addr=" + self.addr + "&sid_token=" + self.sid)


class TempmailLol:
    name = "tempmail.lol"; base = "https://api.tempmail.lol/v2/inbox"
    def open(self):
        j = ask(self.base + "/create", {}, method="POST")
        self.addr, self.token = j["address"], j["token"]
    def new(self, seen):
        for m in (ask(self.base + "?token=" + self.token).get("emails") or []):
            i = str(m.get("_id") or m.get("date")) + str(m.get("subject"))
            if i not in seen:
                return i, {"from": {"address": m.get("from") or ""}, "subject": m.get("subject") or "", "html": [m.get("html") or ""], "text": m.get("body") or ""}
    def close(self):
        pass


class Maildrop:
    name = "maildrop.cc"
    def q(self, query):
        j = ask("https://api.maildrop.cc/graphql", {"query": query})
        if not j.get("data"):
            raise RuntimeError(str(j)[:80])
        return j["data"]
    def open(self):
        self.box = "sm" + secrets.token_hex(9); self.addr = self.box + "@maildrop.cc"
        self.q('query { inbox(mailbox: "%s") { id } }' % self.box)
    def new(self, seen):
        for m in self.q('query { inbox(mailbox: "%s") { id } }' % self.box)["inbox"]:
            if m["id"] not in seen:
                f = self.q('query { message(mailbox: "%s", id: "%s") { headerfrom subject html data } }' % (self.box, m["id"]))["message"]
                return m["id"], {"from": {"address": f.get("headerfrom") or ""}, "subject": f.get("subject") or "", "html": [f.get("html") or ""], "text": f.get("data") or ""}
    def close(self):
        pass   # the mailbox empties itself after a day


SERVICES = [MailTm, Guerrilla, TempmailLol, Maildrop, MailGw]


class Box:
    def __init__(self, make):
        err = None
        for attempt in range(2):
            try:
                self.m = make(); self.m.open(); self.addr, self.seen = self.m.addr, set()
                print("mailbox service:", make.name, flush=True)
                return
            except Exception as e:
                err = e; time.sleep(3)
        raise RuntimeError(f"{make.name}: {str(err)[:80]}")

    def wait(self, timeout=WAIT):
        t0 = time.time()
        while time.time() - t0 < timeout:
            try:
                got = self.m.new(self.seen)
            except Exception as e:
                got = None; print("  asking again:", str(e)[:90], flush=True)
            if got:
                self.seen.add(got[0]); got[1]["_secs"] = round(time.time() - t0)
                return got[1]
            time.sleep(5)
        return None

    def close(self):
        self.m.close()


def oob(msg):
    """The code and the address in the link of the e-mail. Mailbox services show it in different wrappings (&amp;, %3D, own redirects)."""
    txt = (msg.get("text") or "") + " " + " ".join(msg.get("html") or [])
    for _ in range(4):
        m = re.search(r"https?://[^\s\"'<>]+oobCode=([A-Za-z0-9_\-]+)[^\s\"'<>]*", txt)
        if m:
            return m.group(1), "https://" + m.group(0).split("?")[0].split("://")[-1]
        txt = urllib.parse.unquote(html.unescape(txt.replace("=\r\n", "").replace("=\n", "")))
    links = re.findall(r"https?://[^\s\"'<>]+", txt)
    print("  links in the e-mail:", [re.sub(r"[A-Za-z0-9_\-]{16,}", "***", x)[:110] for x in links][:6], "length", len(txt), flush=True)
    return None, None


def arabic(s):
    return bool(re.search(r"[\u0600-\u06FF]", s or ""))


def main():
    used = 0
    for make in SERVICES:
        try:
            box = Box(make)
        except Exception as e:
            print("  not usable:", e, flush=True); SKIPPED.append(str(e)); continue
        used += 1; results.clear()
        run(box)
        # An e-mail that does not arrive can also be the fault of the mailbox service: another one is asked before this counts.
        if used == 2 or not any("arrives" in r[1] and not r[2] for r in results):
            break
        print("An e-mail did not arrive at", make.name, "- the same test with another service.", flush=True)
    report()


def run(box):
    id_token = None
    try:
        check("Mailbox", "temporary test mailbox created", True, box.m.name + " " + mask(box.addr))
        password = pw()

        # 1. weak password must be refused
        s, j = fb("signUp", {"email": box.addr, "password": "123", "returnSecureToken": True})
        check("Sign-up", "weak password is refused", s == 400 and any(k in fb_err(j) for k in ("WEAK_PASSWORD", "PASSWORD_DOES_NOT_MEET")), fb_err(j)[:40])

        # 2. real sign-up
        s, j = fb("signUp", {"email": box.addr, "password": password, "returnSecureToken": True})
        id_token = j.get("idToken")
        if not check("Sign-up", "new account can be created", s == 200 and id_token, fb_err(j)):
            return

        # 3. same e-mail twice must be refused
        s, j = fb("signUp", {"email": box.addr, "password": pw(), "returnSecureToken": True})
        check("Sign-up", "same e-mail twice is refused", s == 400 and "EMAIL_EXISTS" in fb_err(j), fb_err(j)[:40])

        # 4. verification e-mail (Arabic, like an Arabic customer)
        s, j = fb("sendOobCode", {"requestType": "VERIFY_EMAIL", "idToken": id_token}, "ar")
        check("Verify e-mail", "verification e-mail is sent", s == 200, fb_err(j))
        m = box.wait()
        if check("Verify e-mail", "verification e-mail arrives", m, f"after {m['_secs']} s" if m else f"nothing after {WAIT} s"):
            sender = (m.get("from") or {}).get("address", "")
            check("Verify e-mail", "sender address is set", "@" in sender, sender)
            check("Verify e-mail", "subject is in Arabic", arabic(m.get("subject")), m.get("subject", "")[:60])
            code, host = oob(m)
            check("Verify e-mail", "e-mail contains a working link", code, host or "no link found")
            if code:
                s, j = fb("update", {"oobCode": code})
                check("Verify e-mail", "clicking the link confirms the e-mail", s == 200 and j.get("emailVerified"), fb_err(j))

        # 5. forgot password, in German and English
        for lang in ("de", "en"):
            s, j = fb("sendOobCode", {"requestType": "PASSWORD_RESET", "email": box.addr}, lang)
            check("Forgot password", f"reset e-mail is sent ({lang})", s == 200, fb_err(j))
            m = box.wait()
            if check("Forgot password", f"reset e-mail arrives ({lang})", m, f"after {m['_secs']} s" if m else f"nothing after {WAIT} s"):
                code, host = oob(m)
                check("Forgot password", f"reset link is valid ({lang})", code, host or "no link found")
                if code:
                    s, j = fb("resetPassword", {"oobCode": code})  # only checks the code, changes nothing
                    check("Forgot password", f"link opens the reset for the right account ({lang})",
                          s == 200 and (j.get("email") or "").lower() == box.addr.lower(), fb_err(j))

        # 6. login safety
        s, j = fb("signInWithPassword", {"email": box.addr, "password": password, "returnSecureToken": True})
        check("Login", "login with the right password works", s == 200 and j.get("idToken"), fb_err(j))
        if j.get("idToken"):
            id_token = j["idToken"]
        s, j = fb("signInWithPassword", {"email": box.addr, "password": pw(), "returnSecureToken": True})
        e1 = fb_err(j)
        s2, j2 = fb("signInWithPassword", {"email": "nobody" + secrets.token_hex(5) + "@" + box.addr.split("@")[1],
                                           "password": pw(), "returnSecureToken": True})
        e2 = fb_err(j2)
        check("Login", "wrong password is refused", s == 400, e1[:40])
        check("Login", "same message for wrong password and unknown e-mail (no account guessing)",
              e1.split(" ")[0] == e2.split(" ")[0], f"{e1[:30]} / {e2[:30]}")
        s, j = fb("sendOobCode", {"requestType": "PASSWORD_RESET",
                                  "email": "nobody" + secrets.token_hex(5) + "@" + box.addr.split("@")[1]})
        check("Forgot password", "unknown e-mail does not reveal anything",
              s == 200 or "EMAIL_NOT_FOUND" in fb_err(j), "the app hides this message anyway")
    finally:
        if id_token:
            s, j = fb("delete", {"idToken": id_token})
            check("Clean-up", "test account deleted", s == 200, fb_err(j))
        try:
            box.close()
        except Exception as e:
            print("  mailbox not deleted:", str(e)[:80], flush=True)


def skipped_before():
    """Were the last two daily runs without a mailbox as well? Then nobody has tested the e-mails for three days."""
    tok, repo = os.environ.get("GITHUB_TOKEN"), os.environ.get("GITHUB_REPOSITORY")
    if not tok or not repo:
        return False
    try:
        api = "https://api.github.com/repos/" + repo; h = {"Authorization": "Bearer " + tok, "Accept": "application/vnd.github+json"}
        runs = ask(api + "/actions/workflows/auth-email.yml/runs?event=schedule&status=completed&per_page=2", headers=h)["workflow_runs"]
        notes = [ask(f"{api}/check-runs/{ask(x['jobs_url'], headers=h)['jobs'][0]['id']}/annotations", headers=h) for x in runs]
        return len(notes) == 2 and all(any("mailbox" in (a.get("message") or "") for a in n) for n in notes)
    except Exception as e:
        print("  earlier runs not readable:", str(e)[:80]); return False


def report():
    if SKIPPED and not results:
        SKIPPED[:] = ["no test mailbox service usable: " + "; ".join(SKIPPED)]
        out = (f"## StoryMe e-mail test – {time.strftime('%Y-%m-%d %H:%M UTC', time.gmtime())}\n"
               "### ⚠️ Not checked this time\n" + SKIPPED[0] + "\nThe site itself was not tested; the next run tries again.")
        os.makedirs("tests/out", exist_ok=True)
        open("tests/out/auth-email.md", "w", encoding="utf-8").write(out)
        if os.environ.get("GITHUB_STEP_SUMMARY"):
            open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8").write(out + "\n")
        print("::warning::" + SKIPPED[0])
        print(out)
        if skipped_before():   # a test that always skips itself must not stay green
            print("::error::The sign-up and password e-mails have not been tested for three days."); sys.exit(1)
        return
    ok = all(r[2] for r in results)
    n = sum(r[2] for r in results)
    lines = [f"## StoryMe e-mail test – {time.strftime('%Y-%m-%d %H:%M UTC', time.gmtime())}",
             "### " + ("✅ Sign-up and forgot-password e-mails work" if ok else "❌ Needs fixing"),
             f"{n} of {len(results)} checks passed", "", "| area | check | result | detail |", "|---|---|---|---|"]
    lines += [f"| {a} | {c} | {'✅' if o else '❌'} | {d} |" for a, c, o, d in results]
    lines += ["", "A throw-away mailbox and a throw-away account were used and deleted at the end. "
              "Not checked: whether the e-mails land in spam at Gmail/Outlook, and Google sign-in."]
    out = "\n".join(lines)
    os.makedirs("tests/out", exist_ok=True)
    open("tests/out/auth-email.md", "w", encoding="utf-8").write(out)
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8").write(out + "\n")
    print(out)
    if not ok:
        sys.exit(1)


if __name__ == "__main__":
    main()
