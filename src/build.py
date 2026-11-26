"""Builds index.html, story.html, problem.html, trust.html from index.src.html."""
import os
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
import re, pathlib
src = pathlib.Path('src/index.src.html').read_text()
LOGO = pathlib.Path('src/logo_d.txt').read_text()
HERO2 = pathlib.Path('src/hero2.html').read_text()
AFTER = pathlib.Path('src/home.after.html').read_text()
STORY_ADD = pathlib.Path('src/story.add.html').read_text()
TRUST_ADD = pathlib.Path('src/trust.add.html').read_text()

def cut(a, b):
    return src[src.index(a):src.index(b)]

HEAD  = src[:src.index('<!-- NAV -->')]
# fonts (base64 @font-face) go to a shared stylesheet, cached across pages and safe from file://
FONTS = re.findall(r'@font-face\{[^}]*\}', HEAD)
pathlib.Path('assets/fonts.css').write_text('\n'.join(FONTS) + '\n')
for f in FONTS:
    HEAD = HEAD.replace(f + '\n', '').replace(f, '')
HEAD = HEAD.replace('<style>', '<link rel="stylesheet" href="assets/fonts.css">\n<style>', 1)
NAV   = cut('<!-- NAV -->', '<!-- HERO -->')
HERO  = cut('<!-- HERO -->', '<!-- I — SHOW UP -->')
SHOW  = cut('<!-- I — SHOW UP -->', '<!-- I — CONNECTION -->')
CONN  = cut('<!-- I — CONNECTION -->', '<!-- II — PROBLEM -->')
PROB  = cut('<!-- II — PROBLEM -->', '<!-- IV — PROOF -->')
PROOF = cut('<!-- IV — PROOF -->', '<!-- V — TRUST -->')
TRUST = cut('<!-- V — TRUST -->', '<!-- VI — BOOK -->')
BOOK  = cut('<!-- VI — BOOK -->', '<!-- FOOTER -->')
FOOT  = cut('<!-- FOOTER -->', '<div class="lb"')
TAIL  = src[src.index('<div class="lb"'):]

def sub(s, a, b):
    assert a in s, a[:70]
    return s.replace(a, b)

# ---- nav: home link + page links
NAV = sub(NAV, 'href="index.html#top" class="logo"', 'href="index.html" class="logo"')
BTN = '<a class="btn cal" href="#" data-i18n="nav.cta">Book a call <span class="arr">→</span></a>'
NAV = sub(NAV, BTN, BTN +
  '\n    <div class="menu-wrap"><button class="menu-btn" id="menuBtn" aria-haspopup="true" aria-expanded="false" aria-label="Menu"><i></i><i></i><i></i></button>'
  '<nav class="menu-pop" id="menuPop">'
  '<a href="story.html" data-page="story"><b data-i18n="nl.story">Our story</b><span>01</span></a>'
  '<a href="problem.html" data-page="problem"><b data-i18n="nl.problem">The problem</b><span>02</span></a>'
  '<a href="trust.html" data-page="trust"><b data-i18n="nl.trust">Trust</b><span>03</span></a>'
  '<a href="index.html#faq"><b data-i18n="nl.faq">FAQ</b><span>04</span></a>'
  '<a href="index.html#contact"><b data-i18n="nl.contact">Contact</b><span>05</span></a></nav></div>')

# ---- kickers
PROOF = sub(PROOF, '>IV — Proof<', '>II — Proof<')
BOOK  = sub(BOOK,  '>VI — Your next flight<', '>III — Your next flight<')
CONN  = sub(CONN,  '>II — The business connection<', '>Letter No. 1 — The business connection<')
PROB  = sub(PROB,  '>III — The problem<', '>Letter No. 2 — The problem<')
TRUST = sub(TRUST, '>V — Build the trust<', '>Letter No. 3 — Build the trust<')

# ---- footer: page links
FOOT = sub(FOOT, '<a href="#" class="cal" data-i18n="f.cta">Book a call</a>',
  '<a href="#" class="cal" data-i18n="f.cta">Book a call</a>\n'
  '        <a href="story.html" data-i18n="nl.story">Our story</a>\n'
  '        <a href="problem.html" data-i18n="nl.problem">The problem</a>\n'
  '        <a href="trust.html" data-i18n="nl.trust">Trust</a>')

LETTERS = [
  ('story',   'No. 01', 'c.t', 'The distance between two people.', 'l.d1', 'Aéropostale, Saint-Exupéry, and why business is two people closing a distance.'),
  ('problem', 'No. 02', 'p.t', 'Nobody answers anymore.',           'l.d2', 'More automation, less connection. Why the template stopped working.'),
  ('trust',   'No. 03', 't.t', 'Trust is the key word.',            'l.d3', 'Up to 30× more replies, seven clients, and the credentials behind EXUP.'),
]

def letters(exclude=None, home=False):
    cards = []
    for i, (page, no, tk, title, dk, desc) in enumerate([l for l in LETTERS if l[0] != exclude]):
        cards.append(f'''      <a class="env reveal d{i+1}" href="{page}.html">
        <span class="env-top"><span class="caps">{no}</span><span class="env-pm">PAR<br>AVION</span></span>
        <b class="bf" data-i18n="{tk}">{title}</b>
        <span class="env-desc" data-i18n="{dk}">{desc}</span>
        <span class="env-open caps" data-i18n="l.open">Open the letter →</span>
      </a>''')
    k, kt = ('l.k', 'More letters') if home else ('l.k2', 'Keep reading')
    t, tt = ('l.t', 'Read the full story.') if home else ('l.t2', 'The other letters.')
    return f'''<!-- LETTERS -->
<section class="sec letters">
  <div class="wrap">
    <div class="kicker reveal" data-i18n="{k}">{kt}</div>
    <h2 class="bf h2 reveal d1" data-i18n="{t}">{tt}</h2>
    <div class="envs{' two' if exclude else ''}">
{chr(10).join(cards)}
    </div>
  </div>
</section>

'''

def page(name, title, body, body_class=''):
    head = sub(HEAD, '<title>EXUP — Outreach is human again.</title>', f'<title>{title}</title>')
    if body_class:
        head = sub(head, '<body>', f'<body class="{body_class}" data-page="{name}">')
    html = head + NAV + body + FOOT + TAIL
    return html.replace('{{LOGO_D}}', LOGO)

out = {
  'index.html':   page('home', 'EXUP — Outreach is human again.', HERO + SHOW + PROOF + letters(home=True) + BOOK),
  'story.html':   page('story', 'The distance between two people — EXUP', '<main class="sub">\n' + CONN + '</main>\n' + letters('story') + BOOK, 'subpage'),
  'problem.html': page('problem', 'Nobody answers anymore — EXUP', '<main class="sub">\n' + PROB + '</main>\n' + letters('problem') + BOOK, 'subpage'),
  'trust.html':   page('trust', 'Trust & data security — EXUP', '<main class="sub">\n' + TRUST + TRUST_ADD + '</main>\n' + letters('trust') + BOOK, 'subpage'),
}
for f, h in out.items():
    pathlib.Path(f).write_text(h)
    print(f, len(h) // 1024, 'KB')

# ---------------- home-v2 (mockup: Riviera backgrounds, mixed type) ----------------
V2 = pathlib.Path('src/v2.sections.html').read_text()
def grab(a, b, src_=src):
    i = src_.index(a); return src_[i:src_.index(b, i)]
TV_ = grab('<div class="tv reveal" id="tv">', '<div class="ring-stage')
RING_ = src[src.index('<div class="ring-stage'):src.index('</p>', src.index('class="ring-hint')) + 4]
RING_ = re.sub(r'\s*<div class="channels">.*?</div>', '', RING_, flags=re.S)       # channels shown once, in the demo
DEMO_ = grab('<!-- ONE YOU, EVERY CHANNEL -->', '<!-- I — CONNECTION -->')
DEMO_ = re.sub(r'\s*<div class="demo-stat.*?</div>', '', DEMO_, count=1, flags=re.S)  # 25x lives on Trust only
DEMO_ = re.sub(r'\s*<div><span class="caps" data-i18n="ch.m1">Channels</span><b>.*?</b></div>', '', DEMO_, flags=re.S)

DEMO_ = re.sub(r'<h2 class="bf h2 reveal d1" data-i18n="ch.t">.*?</h2>',
  '<h2 class="mix light reveal d1" data-i18n="v2.t3">Every <span class="bf">channel.</span><br>Every <span class="bf hl">language.</span></h2>', DEMO_, flags=re.S)
PROOF_ = grab('<div class="cards">', '<!-- V — TRUST -->'); PROOF_ = PROOF_[:PROOF_.rindex('</div>\n</section>')]
TICKET_ = grab('<div class="ticket reveal d3">', '<!-- FOOTER -->'); TICKET_ = TICKET_[:TICKET_.rindex('</div>\n</section>')]
V2 = V2.replace('{{TV}}', TV_).replace('{{RING}}', RING_).replace('{{DEMO}}', DEMO_).replace('{{PROOF}}', PROOF_).replace('{{TICKET}}', TICKET_)
PROOF_ = re.sub(r'<i class="tape"></i>', '', PROOF_)
V2 = V2.replace('{{PROOF_CLEAN}}', '')
_pi = V2.index('<!-- V2 · IV — SEE IT LAND'); _pj = V2.index('<!-- ', _pi + 10)
PROOF_SEC = V2[_pi:_pj]; V2 = V2[:_pi] + V2[_pj:]
story2 = page('story', 'Our story — EXUP', '<main class="sub">\n' + STORY_ADD + CONN + PROOF_SEC.replace('<i class="tape"></i>', '') + '</main>\n' + letters('story') + BOOK, 'subpage')
pathlib.Path('story.html').write_text(story2); out['story.html'] = story2; print('story.html (+proof)', len(story2)//1024, 'KB')
home = page('home', 'EXUP — Speak to anyone.', HERO2 + '<div class="hero-wrap" id="heroWrap">' + HERO + '<div class="hero-fade" id="heroFade"></div></div>' + V2 + AFTER)
home = home.replace('<i class="tape"></i>', '').replace('<body>', '<body class="home">', 1)
out['index.html'] = home
pathlib.Path('index.html').write_text(home); print('index.html (v2)', len(home)//1024, 'KB')
