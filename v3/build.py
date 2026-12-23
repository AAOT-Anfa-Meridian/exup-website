"""Builds the v3 pages (index, story, problem, trust) from v3/pages/*.html.
Run from the repo root:  python3 v3/build.py"""
import pathlib, re, os
os.chdir(pathlib.Path(__file__).resolve().parent.parent)
V = pathlib.Path('v3')
head, chrome, foot = (V / 'head.html').read_text(), (V / 'chrome.html').read_text(), (V / 'foot.html').read_text()
LOGO = pathlib.Path('src/logo_d.txt').read_text().strip()
import json, html as _h, datetime
# ---- SEO / GEO ----------------------------------------------------------------------------------
SITE = 'https://exup.world'          # TODO: confirm once the domain is live on Netlify
OG_IMG = SITE + '/assets/og/exup-share.jpg'
ORG = {"@type": "Organization", "@id": SITE + "/#org", "name": "EXUP", "url": SITE + "/",
       "logo": SITE + "/assets/og/exup-share.jpg", "email": "benchekroun@anfameridian.com",
       "description": "EXUP sends cold outreach as a personal AI video of the founder: by name, in the prospect's language, on the channel they read.",
       "sameAs": ["https://www.instagram.com/exup.world/"],
       "founder": [{"@type": "Person", "name": "Yanis Benchekroun", "jobTitle": "Co-Founder & President", "sameAs": "https://linkedin.com/in/yanisbenchek"},
                   {"@type": "Person", "name": "David Zufrieden", "jobTitle": "Co-Founder & CTO", "sameAs": "https://www.linkedin.com/in/david-zufrieden/"}]}
SITE_LD = {"@type": "WebSite", "@id": SITE + "/#site", "name": "EXUP", "url": SITE + "/", "publisher": {"@id": SITE + "/#org"}, "inLanguage": ["en", "fr"]}
PUBLIC = ['index.html', 'why.html', 'how.html', 'for.html', 'trust.html', 'faq.html']
# the Journal: v3/journal/*.md become v3/pages/journal.html + one page per article (dated ones only, see make.py)
import importlib.util as _iu
_spec = _iu.spec_from_file_location('journal_make', V / 'journal' / 'make.py'); _jm = _iu.module_from_spec(_spec); _spec.loader.exec_module(_jm)
PUBLIC += _jm.build()
def url_of(name): return SITE + '/' if name == 'index.html' else f'{SITE}/{name}'
def faq_ld(body):
    qa = re.findall(r'data-i18n="(q\d+)">([^<]+)</span>.*?data-i18n="a\d+">(.*?)</p>', body, flags=re.S)
    return {"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": _h.unescape(q.strip()),
            "acceptedAnswer": {"@type": "Answer", "text": _h.unescape(re.sub(r'<[^>]+>', '', a)).strip()}} for _, q, a in qa]}
def lighten(body):
    # posters of videos that wait for the viewport: fetched by exup.js when close (planeBg handles its own)
    body = re.sub(r'(<video(?![^>]*id="planeBg")[^>]*preload="none"[^>]*?) poster="', r'\1 data-poster="', body)
    # page heroes: a phone-sized copy, picked by CSS through custom properties
    def hero(m):
        src = m.group(1); mob = re.sub(r'\.jpg$', '-m.jpg', src)
        if not pathlib.Path(mob).exists():
            from PIL import Image
            im = Image.open(src).convert('RGB'); w = 900; im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
            im.save(mob, quality=74, optimize=True, progressive=True)
        return m.group(0)
    re.sub(r'class="bgimg" style="background-image:url\(([^)]+)\)"', hero, body)
    return body
import hashlib
def bust(html):
    # ?v=<content hash> on local scripts and styles: a new deploy is fetched even where an old copy is cached
    def v(m):
        f = pathlib.Path(m.group(2))
        return m.group(0) if not f.exists() else f'{m.group(1)}="{m.group(2)}?v={hashlib.md5(f.read_bytes()).hexdigest()[:8]}"'
    return re.sub(r'(src|href)="(assets/[^"?#]+\.(?:js|css))"', v, html)
def seo(name, meta, body):
    if name not in PUBLIC: return '<meta name="robots" content="noindex">'
    t, d, u = _h.escape(meta['TITLE']), _h.escape(meta.get('DESC', '')), url_of(name)
    graph = [ORG, SITE_LD, {"@type": "WebPage", "@id": u, "url": u, "name": meta['TITLE'], "description": meta.get('DESC', ''), "isPartOf": {"@id": SITE + "/#site"}, "about": {"@id": SITE + "/#org"}}]
    if name == 'faq.html': graph.append(faq_ld(body))
    art = meta.get('ARTICLE')
    if art:   # a Journal article: BlogPosting, its own picture when shared
        slug, date, author, img, headline = art.split('|', 4)
        pic = f'{SITE}/assets/img/journal/{img}.jpg'
        graph[2]["@type"] = "WebPage"
        graph.append({"@type": "BlogPosting", "@id": u + "#article", "mainEntityOfPage": {"@id": u}, "headline": headline,
                      "description": meta.get('DESC', ''), "image": pic, "datePublished": date, "dateModified": date,
                      "author": {"@type": "Person", "name": author}, "publisher": {"@id": SITE + "/#org"}, "inLanguage": "en"})
    if name in ('index.html', 'how.html'):
        graph.append({"@type": "Service", "name": "Personal AI video outreach", "provider": {"@id": SITE + "/#org"}, "areaServed": "Worldwide",
                      "description": "An AI clone of the founder records a personal video for each contact, by name and in their language, delivered by email, LinkedIn or WhatsApp."})
    hero = re.search(r'class="page-hero".*?background-image:url\(([^)]+)\)', body, flags=re.S)
    og_img = f'{SITE}/assets/img/journal/{art.split("|")[3]}.jpg' if art else OG_IMG
    out = [f'<link rel="canonical" href="{u}">',
           f'<meta property="og:type" content="{"article" if art else "website"}"><meta property="og:site_name" content="EXUP">',
           f'<meta property="og:title" content="{t}"><meta property="og:description" content="{d}">',
           f'<meta property="og:url" content="{u}"><meta property="og:image" content="{og_img}">' + ('' if art else '<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">'),
           '<meta property="og:locale" content="en_US"><meta property="og:locale:alternate" content="fr_FR">',
           f'<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="{t}"><meta name="twitter:description" content="{d}"><meta name="twitter:image" content="{og_img}">',
           '<meta name="robots" content="index,follow,max-image-preview:large">']
    if hero:
        src = hero.group(1); mob = re.sub(r'\.jpg$', '-m.jpg', src)
        out.append(f'<link rel="preload" as="image" href="{mob}" media="(max-width:760px)" fetchpriority="high"><link rel="preload" as="image" href="{src}" media="(min-width:761px)" fetchpriority="high">')
        out.append(f'<style>@media (max-width:760px){{.page-hero .bgimg{{background-image:url({mob})!important}}}}</style>')   # url() resolves against the page here
    out.append('<script type="application/ld+json">' + json.dumps({"@context": "https://schema.org", "@graph": graph}, ensure_ascii=False) + '</script>')
    return '\n'.join(out)

# the invitation in the footer can carry a page's own line (How it works: "Let's make you grow.")
FOOT_H = {'how': '<h3 data-i18n="ps.grow">Let’s make <br>you grow.</h3>'}
# pages that keep a single screen: no invitation block in the footer (Trust: its own line books the call)
FOOT_BARE = {'trust'}
def foot_for(meta):
    page = meta.get('PAGE', '')
    if page in FOOT_BARE:
        return re.sub(r'\n    <div class="foot-main">.*?\n    </div>\n(?=    <div class="foot-legal">)', '\n', foot, flags=re.S)
    h = FOOT_H.get(page)
    return foot.replace('<h3 data-i18n="ps.h">Pick your <br>15 minutes.</h3>', h) if h else foot

for page in sorted((V / 'pages').glob('*.html')):
    body = page.read_text()
    meta = dict(re.findall(r'<!--\s*(\w+):\s*(.*?)\s*-->', body.split('\n\n', 1)[0]))
    body = re.sub(r'^(<!--.*?-->\s*)+', '', body, flags=re.S)
    body = lighten(body)
    extra = ''.join(f'<script src="{s.strip()}"></script>\n' for s in meta.get('JS', '').split(',') if s.strip())
    extra += ''.join(f'<script type="module" src="{s.strip()}"></script>\n' for s in meta.get('MODULE', '').split(',') if s.strip())
    html = (head.replace('{{TITLE}}', meta['TITLE']).replace('{{DESC}}', meta.get('DESC', '')).replace('{{SEO}}', seo(page.name, meta, body))
            + f'<body class="{meta.get("BODY","")}" data-theme="{meta.get("THEME","night")}" data-page="{meta.get("PAGE","")}">\n'
            + chrome.replace('{{LOGO_D}}', LOGO).replace('{{FROM}}', meta.get('FROM', 'Monaco'))
            + '<main id="main">\n' + body + '\n</main>\n'
            + foot_for(meta).replace('{{EXTRA_JS}}', extra))
    out = pathlib.Path(page.name)
    out.write_text(bust(html))
    print(out, len(html) // 1024, 'KB')

# ---- sitemap, robots ---------------------------------------------------------------------------
today = datetime.date.today().isoformat()
pathlib.Path('sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    + ''.join(f'  <url><loc>{url_of(n)}</loc><lastmod>{today}</lastmod><priority>{"1.0" if n == "index.html" else "0.8"}</priority></url>\n' for n in PUBLIC) + '</urlset>\n')
ROBOTS = ["# EXUP: search engines and AI assistants may read every public page",
          "User-agent: *", "Allow: /", "Disallow: /lab.html", ""]
for bot in ["GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-SearchBot", "PerplexityBot", "Google-Extended"]:
    ROBOTS += [f"User-agent: {bot}", "Allow: /", ""]
ROBOTS.append(f"Sitemap: {SITE}/sitemap.xml")
pathlib.Path('robots.txt').write_text("\n".join(ROBOTS) + "\n")
print('sitemap.xml, robots.txt')
