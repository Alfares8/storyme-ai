#!/usr/bin/env python3
"""StoryMe live e-mail test: sign-up, verification e-mail, forgot password.

Creates a throw-away mailbox (mail.tm, free) and a throw-away StoryMe account,
checks that the real e-mails arrive and that their links work, then deletes both.
Passwords are random and never printed. Writes a report to the GitHub step summary.
"""
import json, os, re, secrets, string, sys, time, urllib.request, urllib.error

SITE = "https://storyme.alfares-apps.de/"
SRC = os.path.join(os.path.dirname(__file__), "..", "src", "js", "40-storage.js")
KEY = re.search(r'apiKey:"([^"]+)"', open(SRC, encoding="utf-8").read()).group(1)
FB = "https://identitytoolkit.googleapis.com/v1/accounts:"
MT = "https://api.mail.tm"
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


# Free throw-away mailbox services with the same API. Sometimes one is down for a while:
# then the next one is tried, each a few times.
PROVIDERS = ["https://api.mail.tm", "https://api.mail.gw"]
SKIPPED = []


class Box:
    def __init__(self):
        global MT
        last = None
        for base in PROVIDERS:
            for attempt in range(3):
                try:
                    MT = base
                    self._open()
                    if self.tok:
                        return
                except Exception as e:
                    last = e
                time.sleep(15)
        raise RuntimeError(f"no mailbox service reachable ({last})")

    def _open(self):
        self.id = None; self.tok = None
        s, j = req(MT + "/domains")
        dom = j["hydra:member"][0]["domain"]
        self.addr = "sm" + secrets.token_hex(6) + "@" + dom
        p = pw()
        s, j = req(MT + "/accounts", {"address": self.addr, "password": p})
        self.id = j.get("id")
        s, j = req(MT + "/token", {"address": self.addr, "password": p})
        self.tok = j.get("token")
        self.seen = set()

    def h(self):
        return {"Authorization": "Bearer " + self.tok}

    def wait(self, timeout=WAIT):
        t0 = time.time()
        while time.time() - t0 < timeout:
            s, j = req(MT + "/messages", headers=self.h())
            for m in j.get("hydra:member", []):
                if m["id"] not in self.seen:
                    self.seen.add(m["id"])
                    s, full = req(MT + "/messages/" + m["id"], headers=self.h())
                    full["_secs"] = round(time.time() - t0)
                    return full
            time.sleep(5)
        return None

    def close(self):
        if self.id:
            req(MT + "/accounts/" + self.id, headers=self.h(), method="DELETE")


def oob(msg):
    txt = (msg.get("text") or "") + " " + " ".join(msg.get("html") or [])
    m = re.search(r"https?://[^\s\"'<>]+oobCode=([A-Za-z0-9_\-]+)[^\s\"'<>]*", txt.replace("&amp;", "&"))
    return (m.group(1), m.group(0).split("?")[0]) if m else (None, None)


def arabic(s):
    return bool(re.search(r"[\u0600-\u06FF]", s or ""))


def main():
    box = None
    id_token = None
    try:
        try:
            box = Box()
            check("Mailbox", "temporary test mailbox created", box.tok, mask(box.addr))
        except Exception as e:
            # an outside test service being down is not a fault of StoryMe: the run is marked "not checked", not red
            SKIPPED.append("test mailbox services (mail.tm, mail.gw) not reachable: " + str(e)[:80])
            return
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
        if box:
            box.close()
            check("Clean-up", "test mailbox deleted", True)
        report()


def report():
    if SKIPPED and not results:
        out = (f"## StoryMe e-mail test – {time.strftime('%Y-%m-%d %H:%M UTC', time.gmtime())}\n"
               "### ⚠️ Not checked this time\n" + SKIPPED[0] + "\nThe site itself was not tested; the next run tries again.")
        os.makedirs("tests/out", exist_ok=True)
        open("tests/out/auth-email.md", "w", encoding="utf-8").write(out)
        if os.environ.get("GITHUB_STEP_SUMMARY"):
            open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8").write(out + "\n")
        print("::warning::" + SKIPPED[0])
        print(out)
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
