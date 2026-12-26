#!/usr/bin/env python3
"""Build StoryMe AI from src/ into the published files.

src/page.html   page markup (without styles and scripts)
src/css/*.css   styles
src/js/*.js     app code, joined in file-name order inside one block

Output:
  /index.html                  start page (language chosen automatically)
  /ar/ /de/ /en/index.html     one page per language, pre-filled texts for Google
  /assets/app.css, app.js      minified with esbuild
  /sitemap.xml

Run:  python3 build.py
"""
import glob, hashlib, html, json, os, re, subprocess

ROOT = os.path.dirname(os.path.abspath(__file__))
SITE = "https://storyme.alfares-apps.de"
ESBUILD = os.environ.get("ESBUILD", "/home/claude/tools/node_modules/.bin/esbuild")
LANGS = ["ar", "de", "en"]

META = {
    "ar": {
        "title": "StoryMe AI – قصص أطفال مخصصة بالذكاء الاصطناعي، طفلك بطل القصة",
        "desc": "اصنع قصة مصورة يكون طفلك بطلها، بالعربية أو الألمانية أو الإنجليزية. رسومات ثلاثية الأبعاد جميلة، قراءة بالصوت، وقصص للأعياد ورمضان. سجّل مجانًا واحصل على 5 قصص.",
        "og": "طفلك بطل القصة. قصص مصورة بالعربية والألمانية والإنجليزية.",
        "kw": "قصص أطفال, قصص اطفال قبل النوم, قصة باسم طفلك, قصص أطفال بالذكاء الاصطناعي, كتاب أطفال مخصص, قصص مصورة للأطفال, قصص أطفال بالعربي, قصص رمضان للأطفال, تعليم الحروف العربية, قصص أطفال بالألمانية, هدية للأطفال, StoryMe",
        "locale": "ar_AR",
    },
    "de": {
        "title": "StoryMe AI – Personalisierte Kindergeschichten mit KI, dein Kind ist der Held",
        "desc": "Erstelle illustrierte Geschichten, in denen dein Kind der Held ist – auf Deutsch, Arabisch oder Englisch. Schöne 3D-Bilder, Vorlesefunktion. Kostenlos registrieren, 5 Geschichten gratis.",
        "og": "Dein Kind ist der Held. Bebilderte Geschichten auf Deutsch, Arabisch und Englisch.",
        "kw": "Kindergeschichten, Gutenachtgeschichten, personalisiertes Kinderbuch, Geschichte mit Namen des Kindes, KI Kindergeschichten, Kinderbuch selbst erstellen, Vorlesegeschichten, Geschichten zum Vorlesen, Buchstaben lernen, zweisprachige Kindergeschichten, Arabisch Kinder, Geschenk für Kinder, StoryMe",
        "locale": "de_DE",
    },
    "en": {
        "title": "StoryMe AI – Personalized AI Children's Stories Starring Your Child",
        "desc": "Create illustrated stories where your child is the hero – in English, German or Arabic. Beautiful 3D pictures, read-aloud, holiday stories. Free sign-up with 5 free stories.",
        "og": "Your child is the hero. Illustrated stories in English, German and Arabic.",
        "kw": "kids stories, bedtime stories, personalized children's book, story with my child's name, AI story generator for kids, custom kids book, read aloud stories, learn the alphabet, bilingual kids stories, Arabic stories for kids, gift for kids, StoryMe",
        "locale": "en_US",
    },
}


def read(p):
    with open(os.path.join(ROOT, p), encoding="utf-8") as f:
        return f.read()


def write(p, s):
    full = os.path.join(ROOT, p)
    os.makedirs(os.path.dirname(full), exist_ok=True)
    with open(full, "w", encoding="utf-8") as f:
        f.write(s)


def esbuild(src, loader):
    r = subprocess.run([ESBUILD, f"--loader={loader}", "--minify", "--charset=utf8", "--target=es2020"],
                       input=src.encode(), capture_output=True)
    if r.returncode:
        raise SystemExit(r.stderr.decode())
    return r.stdout.decode()


def texts():
    """Read the translations (T, OPT) with node, for pre-filled pages and the FAQ."""
    code = read("src/js/10-i18n.js") + "\nprocess.stdout.write(JSON.stringify({T}));"
    r = subprocess.run(["node", "-e", code], capture_output=True)
    if r.returncode:
        raise SystemExit(r.stderr.decode())
    return json.loads(r.stdout)["T"]


def prefill(markup, T, lang):
    """Put the page language's texts into data-i / data-ip / data-ia elements."""
    def tr(k):
        v = T[lang].get(k, T["en"].get(k))
        return v if isinstance(v, str) else None

    def inner(m):
        v = tr(m.group(2))
        return m.group(1) + html.escape(v, quote=False) + m.group(4) if v is not None and "<" not in m.group(3) else m.group(0)

    markup = re.sub(r'(<[a-z0-9]+[^>]*\sdata-i="([\w]+)"[^>]*>)([^<]*)(</)', inner, markup)
    markup = re.sub(r'(data-ip="(\w+)"[^>]*?placeholder=")[^"]*(")',
                    lambda m: m.group(1) + html.escape(tr(m.group(2)) or "") + m.group(3), markup)
    return markup


def jsonld(T, lang):
    faq = T[lang].get("faq") or []
    data = [
        {
            "@context": "https://schema.org", "@type": "WebApplication", "name": "StoryMe AI",
            "url": f"{SITE}/{lang}/", "applicationCategory": "EducationalApplication",
            "operatingSystem": "Web", "inLanguage": LANGS,
            "description": META[lang]["desc"],
            "keywords": META[lang]["kw"], "isAccessibleForFree": True,
            "audience": {"@type": "PeopleAudience", "suggestedMinAge": 2, "suggestedMaxAge": 10},
            "publisher": {"@type": "Organization", "name": "StoryMe AI", "url": SITE},
            "offers": [
                {"@type": "Offer", "name": "Free", "price": "0", "priceCurrency": "EUR"},
                {"@type": "Offer", "name": "Starter", "price": "4.99", "priceCurrency": "EUR", "description": "New visitors: first month free on first sign-up (5 stories)"},
                {"@type": "Offer", "name": "Family", "price": "9.99", "priceCurrency": "EUR"},
                {"@type": "Offer", "name": "Single story", "price": "0.99", "priceCurrency": "EUR"},
            ],
        }
    ]
    if faq:
        data.append({
            "@context": "https://schema.org", "@type": "FAQPage", "inLanguage": lang,
            "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faq],
        })
    return "\n".join(f'<script type="application/ld+json">{json.dumps(d, ensure_ascii=False)}</script>' for d in data)


def head(lang, css_v):
    m = META[lang or "en"]
    url = f"{SITE}/{lang}/" if lang else f"{SITE}/"
    # the fonts of the first screen come with the page, so lines do not break anew when they arrive
    first = ["cairo-arabic-400", "cairo-arabic-600", "cairo-arabic-800"] if lang == "ar" else ["inter-latin-400", "inter-latin-600", "nunito-latin-900"] if lang else []
    pre = "\n".join(f'<link rel="preload" as="font" type="font/woff2" href="/fonts/{f}-normal.woff2" crossorigin>' for f in first)
    alts = "\n".join(f'<link rel="alternate" hreflang="{l}" href="{SITE}/{l}/">' for l in LANGS)
    return f"""<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="strict-origin-when-cross-origin">
<meta http-equiv="Content-Security-Policy" content="object-src 'none'; base-uri 'self'; form-action 'self' https://checkout.stripe.com https://billing.stripe.com">
  <script>if(window.top!==window.self){{try{{if(top.location.origin!==location.origin)throw 0}}catch(e){{top.location.href=location.href}}}}</script>
<title>{html.escape(m['title'])}</title>
<meta name="description" content="{html.escape(m['desc'])}">
<meta name="keywords" content="{html.escape(m['kw'])}">
<meta name="robots" content="index, follow, max-image-preview:large">
<link rel="canonical" href="{url}">
{alts}
<link rel="alternate" hreflang="x-default" href="{SITE}/">
<meta name="theme-color" content="#2b2640">
<meta property="og:type" content="website">
<meta property="og:site_name" content="StoryMe AI">
<meta property="og:title" content="{html.escape(m['title'])}">
<meta property="og:description" content="{html.escape(m['og'])}">
<meta property="og:url" content="{url}">
<meta property="og:locale" content="{m['locale']}">
<meta property="og:image" content="{SITE}/img/og.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="StoryMe"><link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="preconnect" href="https://storyme-img.storyme-ai.workers.dev" crossorigin>
<link rel="dns-prefetch" href="https://storyme-img.storyme-ai.workers.dev">
<link rel="preload" as="image" href="/img/hero.webp" fetchpriority="high">
{pre}
<link rel="stylesheet" href="/assets/app.css?v={css_v}">"""


def marketing():
    """About, Contact and Blog pages in every language (plain fast HTML, indexed by Google). Returns their paths for the sitemap."""
    C = json.loads(read("src/content.json"))
    style = """:root{color-scheme:light dark;--bg:light-dark(#FFF7E9,#1d1a2b);--ink:light-dark(#343044,#f4efff);--mut:light-dark(#817C91,#b9b2cc);--pu:#8B78E6;--card:light-dark(#fff,#2a2540)}
body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.75 Inter,Cairo,system-ui,sans-serif}
header,main,footer{max-width:780px;margin:auto;padding:0 max(5vw,16px)}
header{display:flex;flex-wrap:wrap;gap:6px 16px;align-items:center;padding-top:18px;padding-bottom:6px}
header a{color:var(--ink);text-decoration:none;font-weight:700;min-height:44px;display:inline-flex;align-items:center}
header .logo{font:900 22px Nunito,sans-serif;margin-inline-end:auto}
main{padding-bottom:40px}h1{font:900 clamp(30px,5vw,42px)/1.15 Nunito,Cairo,sans-serif;margin:18px 0}
h2{font:800 22px/1.3 Nunito,Cairo,sans-serif;margin:26px 0 6px}a{color:var(--pu)}
.cta{display:inline-flex;align-items:center;min-height:48px;padding:0 22px;border-radius:999px;background:var(--pu);color:#fff;font-weight:800;text-decoration:none;margin:18px 0}
.post{background:var(--card);border-radius:18px;padding:16px 20px;margin:14px 0;box-shadow:0 4px 18px rgba(0,0,0,.06)}
.post h2{margin-top:4px}footer{color:var(--mut);font-size:14px;padding-bottom:30px}"""
    paths = []

    def page(lang, rel, title, desc, h1, body_html, kind="website"):
        d = "rtl" if lang == "ar" else "ltr"
        n = C[lang]["nav"]
        url = f"{SITE}/{lang}/{rel}"
        alts = "".join(f'<link rel="alternate" hreflang="{l}" href="{SITE}/{l}/{rel}">' for l in LANGS)
        depth = "../" * rel.count("/")
        ld = json.dumps({"@context": "https://schema.org", "@type": "Article" if kind == "article" else "WebPage", "headline" if kind == "article" else "name": title, "inLanguage": lang, "url": url, "publisher": {"@type": "Organization", "name": "StoryMe AI", "url": SITE}}, ensure_ascii=False)
        html_ = f"""<!DOCTYPE html>
<html lang="{lang}" dir="{d}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(title)}</title>
<meta name="description" content="{html.escape(desc)}">
<meta name="robots" content="index, follow">
<link rel="canonical" href="{url}">
{alts}
<meta property="og:type" content="{'article' if kind == 'article' else 'website'}">
<meta property="og:title" content="{html.escape(title)}">
<meta property="og:description" content="{html.escape(desc)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{SITE}/img/og.jpg">
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/fonts/fonts.css">
<style>{style}</style>
<script type="application/ld+json">{ld}</script>
</head>
<body>
<header><a class="logo" dir="ltr" href="{depth}./">StoryMe <span style="color:#8B78E6">AI</span></a><a href="{depth}about.html">{n['about']}</a><a href="{depth}blog/">{n['blog']}</a><a href="{depth}contact.html">{n['contact']}</a></header>
<main><h1>{html.escape(h1)}</h1>
{body_html}
<a class="cta" href="{depth}./#create">{n['create']}</a>
</main>
<footer>© StoryMe AI · <a href="/impressum.html">Impressum</a> · <a href="/datenschutz.html">Datenschutz</a> · <a href="/agb.html">AGB</a></footer>
</body>
</html>
"""
        write(f"{lang}/{rel}", html_)
        paths.append(rel)

    P = lambda xs: "".join(f"<p>{html.escape(x)}</p>" for x in xs)
    for lang in LANGS:
        c = C[lang]
        a = c["about"]; page(lang, "about.html", a["title"], a["desc"], a["h1"], P(a["body"]))
        k = c["contact"]
        page(lang, "contact.html", k["title"], k["desc"], k["h1"], P(k["body"]) + f'<p><a class="cta" href="mailto:info@alfares-apps.de">✉️ {html.escape(k["mail"])}: info@alfares-apps.de</a></p><h2>{html.escape(k["faq"])}</h2><p><a href="./#faq">{html.escape(k["faqLink"])}</a></p>')
        b = c["blog"]
        lst = "".join(f'<article class="post"><h2><a href="{p["slug"]}.html">{html.escape(p["title"])}</a></h2><p>{html.escape(p["desc"])}</p><a href="{p["slug"]}.html">{c["nav"]["read"]} →</a></article>' for p in c["posts"])
        page(lang, "blog/index.html", b["title"], b["desc"], b["h1"], lst)
        for p in c["posts"]:
            page(lang, f'blog/{p["slug"]}.html', p["title"] + " | StoryMe AI", p["desc"], p["title"], P(p["body"]), "article")
    return sorted(set(paths))


def main():
    T = texts()
    # styles: fonts first (absolute urls), then app css
    fonts = read("fonts/fonts.css").replace("url(fonts/", "url(/fonts/")
    css = esbuild(fonts + "\n" + "\n".join(read(p) for p in sorted(glob.glob(os.path.join(ROOT, "src/css/*.css")))), "css")
    js_src = "{\n" + "\n".join(read(p) for p in sorted(glob.glob(os.path.join(ROOT, "src/js/*.js")))) + "\n}\n"
    subprocess.run(["node", "--check", "-"], input=js_src.encode(), check=True)
    js = esbuild(js_src, "js")
    css_v = hashlib.sha1(css.encode()).hexdigest()[:8]
    js_v = hashlib.sha1(js.encode()).hexdigest()[:8]
    write("assets/app.css", css)
    write("assets/app.js", js)

    # texts of the example stories for the storyteller recordings (tools/voices.py); split exactly like the reader does
    v, ex = read("src/js/83-voice.js"), read("src/js/60-examples.js")
    code = (ex[ex.index("const EX=["):ex.index("function exL(")] + v[v.index("const QUOTE="):v.index("let reading=")] +
            "const o=[];for(const s of EX)for(const l of ['ar','de','en'])s.pages.forEach((p,i)=>o.push({file:s.id+'-'+l+'-'+(i+1),lang:l,"
            "pieces:pieces(l===s.lang?p.text:EXTR[s.id][l].pages[i])}));process.stdout.write(JSON.stringify(o,null,1));")
    write("voices.json", subprocess.run(["node", "-e", code], capture_output=True, check=True).stdout.decode() + "\n")

    page = read("src/page.html")
    hero = ('<span class="ai"><img alt="" src="/img/hero.webp" width="768" height="768" fetchpriority="high" '
            'class="ok" decoding="async"></span>')
    # Holiday banner: chosen before the first paint, so the page does not jump.
    router = read("src/js/55-router.js")
    season_src = router[router.index("const SEASONS="):router.index("function renderFest")]
    for lang in LANGS:
        L = lang or "ar"
        p = page
        p = re.sub(r"<head>.*?</head>", "<head>\n" + head(lang, css_v) + "\n" + jsonld(T, L) + "\n</head>", p, flags=re.S)
        p = re.sub(r'<html lang="[^"]*" dir="[^"]*">', f'<html lang="{L}" dir="{"rtl" if L == "ar" else "ltr"}">', p)
        p = p.replace('<div id="heroArt"></div>', f'<div id="heroArt">{hero}</div>')
        fest = json.dumps(T[L]["fest"], ensure_ascii=False)
        pre = ("<script>(function(){" + season_src + "var k=season();if(!k)return;var x=" + fest +
               "[k];var f=document.getElementById('fest');f.hidden=false;"
               "document.getElementById('festT').textContent=x[0];document.getElementById('festP').textContent=x[1];"
               "var b=document.getElementById('festBtn');b.textContent=x[2];b.dataset.idea=x[3];"
               "var a=document.getElementById('festArt');a.dataset.k=k;"
               "a.innerHTML='<span class=\"ai pre\"><img alt=\"\" src=\"/img/mascot-'+k+'.webp\" width=\"768\" height=\"768\" class=\"ok\" decoding=\"async\"></span>'})()</script>")
        p = re.sub(r'(<div class="band fest" id="fest" hidden>.*?</div></div>)', lambda m: m.group(1) + "\n" + pre, p, count=1, flags=re.S)
        if lang:
            p = prefill(p, T, lang)
        boot = f'<script>window.SM_PAGE_LANG="{lang}"</script>\n<script src="/assets/app.js?v={js_v}"></script>'
        p = p.replace("</body>", boot + "\n</body>")
        write(f"{lang}/index.html", p)

    # Start page: sends visitors to their language (keeps #links such as #account), links for search engines.
    links = " · ".join(f'<a href="/{l}/" hreflang="{l}" lang="{l}">{n}</a>' for l, n in [("ar", "العربية"), ("de", "Deutsch"), ("en", "English")])
    root = f"""<!DOCTYPE html>
<html lang="en">
<head>
{head(None, css_v)}
<script>(function(){{var l;try{{l=localStorage.getItem("sm_lang")}}catch(e){{}}if(!/^(ar|de|en)$/.test(l||"")){{l=(navigator.language||"ar").slice(0,2);if(!/^(ar|de|en)$/.test(l))l="ar"}}location.replace("/"+l+"/"+location.search+location.hash)}})()</script>
</head>
<body style="font-family:sans-serif;background:#1e1a2d;color:#fff;text-align:center;padding:40px">
<h1>StoryMe AI</h1>
<p>{links}</p>
</body>
</html>
"""
    write("index.html", root)

    extra = marketing()
    urls = "\n".join(
        f'  <url><loc>{SITE}/{l}/{r}</loc>' + "".join(f'<xhtml:link rel="alternate" hreflang="{a}" href="{SITE}/{a}/{r}"/>' for a in LANGS) + "</url>"
        for r in [""] + [x.replace("index.html", "") for x in extra] for l in LANGS)
    write("sitemap.xml", f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n  <url><loc>{SITE}/</loc></url>\n{urls}\n</urlset>\n')
    print("built", {"css": len(css), "js": len(js), "v": js_v})


if __name__ == "__main__":
    main()
