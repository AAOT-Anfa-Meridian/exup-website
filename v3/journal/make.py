"""The Journal: turns v3/journal/NN-slug.md into pages for v3/build.py (no extra library needed).

Each article is a Markdown file with a front matter block (num, slug, title, seo_title, description, dek,
keyword, kind, author, date, image, image_pos) and an optional "---sources---" list at the end.
Run by v3/build.py. An article dated in the future is left out (and its page removed) unless JOURNAL_ALL=1,
so a weekly rollout is just: rebuild and push on the day. The preview branch is built with JOURNAL_ALL=1.
Writes v3/pages/journal.html and v3/pages/<slug>.html (generated: edit the .md, never the .html)."""
import pathlib, re, html, datetime, os

ROOT = pathlib.Path(__file__).resolve().parent
PAGES = ROOT.parent / 'pages'
AUTHORS = {'David Zufrieden': ('Co-Founder & CTO', 'assets/img/people/david-sunset.jpg', 'https://www.linkedin.com/in/david-zufrieden/'),
           'Yanis Benchekroun': ('Co-Founder & President', 'assets/img/people/yanis.jpg', 'https://linkedin.com/in/yanisbenchek')}
GEN = '<!-- GENERATED: by v3/journal/make.py from v3/journal/*.md, do not edit -->'


def parse(path):
    raw = path.read_text()
    m = re.match(r'---\n(.*?)\n---\n(.*)', raw, flags=re.S)
    meta = dict(re.findall(r'^(\w+):\s*(.*)$', m.group(1), flags=re.M))
    body, _, src = m.group(2).partition('---sources---')
    meta['body'], meta['sources'] = body.strip(), re.findall(r'\[(.+?)\]\((.+?)\)', src)
    meta['date_obj'] = datetime.date.fromisoformat(meta['date'])
    meta['words'] = len(re.findall(r'\w+', body))
    meta['minutes'] = max(2, round(meta['words'] / 230))
    return meta


def inline(t):
    t = html.escape(t, quote=False)
    t = re.sub(r'`([^`]+)`', lambda m: f'<code class="jr-var">{m.group(1)}</code>', t)
    t = re.sub(r'(?<![>\w])(\{\{\w+\}\})', r'<span class="jr-var">\1</span>', t)
    t = re.sub(r'\[(your name|name|brokerage)\]', r'<span class="jr-slot">[\1]</span>', t)
    t = re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', t)
    t = re.sub(r'(?<![\w*])\*(?!\s)(.+?)\*(?!\w)', r'<em>\1</em>', t)

    def link(m):
        label, href = m.group(1), m.group(2)
        if href == '#book': return f'<a href="#" class="cal">{label}</a>'
        ext = href.startswith('http')
        return f'<a href="{href}"' + (' target="_blank" rel="noopener"' if ext else '') + f'>{label}</a>'
    return re.sub(r'\[(.+?)\]\((.+?)\)', link, t)


def md(text):
    out, blocks = [], re.split(r'\n\s*\n', text.strip())
    for b in blocks:
        lines = b.split('\n')
        if b.startswith('## '):
            out.append(f'<h2>{inline(b[3:].strip())}</h2>')
        elif b.startswith('> '):
            q = ' '.join(l[2:] if l.startswith('> ') else l for l in lines)
            out.append(f'<figure class="jr-script"><figcaption>&#9654; Video script</figcaption><blockquote><p>{inline(q)}</p></blockquote></figure>')
        elif b.startswith('| '):
            rows = [[c.strip() for c in l.strip().strip('|').split('|')] for l in lines if not re.match(r'^\|\s*-', l)]
            head = ''.join(f'<th>{inline(c)}</th>' for c in rows[0])
            body = ''.join('<tr>' + ''.join(f'<td>{inline(c)}</td>' for c in r) + '</tr>' for r in rows[1:])
            out.append(f'<div class="jr-table"><table><thead><tr>{head}</tr></thead><tbody>{body}</tbody></table></div>')
        elif re.match(r'^- ', b):
            out.append('<ul>' + ''.join(f'<li>{inline(l[2:])}</li>' for l in lines) + '</ul>')
        elif re.match(r'^\d+\. ', b):
            out.append('<ol>' + ''.join(f'<li>{inline(re.sub(r"^\d+\.\s*", "", l))}</li>' for l in lines) + '</ol>')
        elif len(lines) == 2 and re.fullmatch(r'\*\*.+\*\*', lines[0]):          # FAQ: bold question, answer under it
            out.append(f'<div class="jr-qa"><p class="jr-q">{inline(lines[0][2:-2])}</p><p>{inline(lines[1])}</p></div>')
        else:
            out.append(f'<p>{inline(" ".join(lines))}</p>')
    return '\n'.join(out)


def fmt(d): return d.strftime('%B %-d, %Y')


def by(a, extra):
    role, photo, li = AUTHORS.get(a['author'], ('', '', ''))
    return (f'<div class="jr-by"><img src="{photo}" alt="{html.escape(a["author"])}" width="44" height="44" loading="lazy">'
            f'<span><b>{html.escape(a["author"])}</b><em>{html.escape(role)}{extra}</em></span></div>')


def card(a, big=False):
    return (f'<a class="jr-card{" big" if big else ""}" href="{a["slug"]}.html" data-reveal>'
            f'<span class="jr-cimg" style="background-image:url(assets/img/journal/{a["image"]}-m.jpg);background-position:{a.get("image_pos", "50% 50%")}"></span>'
            f'<span class="jr-ctx"><span class="jr-k">{a["num"]} · {html.escape(a["kind"])} · {a["minutes"]} min</span>'
            f'<span class="jr-ct bf">{html.escape(a["title"])}</span><span class="jr-cd it">{html.escape(a["dek"])}</span>'
            f'<span class="jr-cm caps">{html.escape(a["author"])} · {fmt(a["date_obj"])}</span></span></a>')


def article_page(a, others):
    src = ''
    if a['sources']:
        src = ('<aside class="jr-src"><p class="jr-k">Sources</p><ul>'
               + ''.join(f'<li><a href="{u}" target="_blank" rel="noopener">{html.escape(t)}</a></li>' for t, u in a['sources']) + '</ul></aside>')
    more = ''.join(card(o) for o in others[:3])
    return f'''<!-- TITLE: {a["seo_title"]} | EXUP Journal -->
<!-- DESC: {a["description"]} -->
<!-- BODY: sub da jr-da jr-post -->
<!-- PAGE: journal -->
<!-- THEME: night -->
<!-- FROM: Journal -->
<!-- JS: assets/v3/pages.js -->
<!-- ARTICLE: {a["slug"]}|{a["date"]}|{a["author"]}|{a["image"]}|{a["title"]} -->
{GEN}

<section class="page-hero lux-hero da-hero da-photo jr-hero" data-theme-sec="night">
  <div class="da-img" style="background-image:url(assets/img/journal/{a["image"]}.jpg);background-position:{a.get("image_pos", "50% 50%")}"></div>
  <div class="wrap">
    <a class="jr-back jr-k" href="journal.html">&larr; The Journal</a>
    <p class="jr-k jr-kind">{a["num"]} · {html.escape(a["kind"])} · Real estate</p>
    <h1 class="bf">{html.escape(a["title"])}</h1>
    <p class="lede it" data-reveal>{html.escape(a["dek"])}</p>
    {by(a, f' · {fmt(a["date_obj"])} · {a["minutes"]} min read')}
  </div>
</section>
<section class="sec jr-body" data-theme-sec="paper">
  <div class="wrap">
    <article class="jr-art">
{md(a["body"])}
    </article>
    {src}
  </div>
</section>
<section class="sec jr-more" data-theme-sec="night">
  <div class="wrap">
    <p class="jr-k">Keep reading</p>
    <div class="jr-grid">{more}</div>
    <p class="jr-all"><a class="caps" href="journal.html">All articles &rarr;</a></p>
  </div>
</section>
'''


def index_page(arts):
    first, rest = arts[0], arts[1:]
    return f'''<!-- TITLE: The EXUP Journal | Personal video outreach for real estate -->
<!-- DESC: Field notes on personal video outreach for real estate agents and brokers: scripts, systems and AI video, from the founders of EXUP. -->
<!-- BODY: sub da jr-da jr-index -->
<!-- PAGE: journal -->
<!-- THEME: night -->
<!-- FROM: Journal -->
<!-- JS: assets/v3/pages.js -->
{GEN}

<section class="page-hero lux-hero da-hero da-photo jr-hero" data-theme-sec="night">
  <div class="da-img" style="background-image:url(assets/img/journal/journal.jpg);background-position:50% 60%"></div>
  <div class="wrap">
    <p class="jr-k jr-kind">The Journal · Real estate</p>
    <h1 class="bf" data-split>The Journal.</h1>
    <p class="lede it" data-reveal>Field notes on personal video outreach. Scripts, systems and AI video for agents and brokers.</p>
  </div>
</section>
<section class="sec jr-list" data-theme-sec="paper">
  <div class="wrap">
    {card(first, big=True)}
    <div class="jr-grid">{''.join(card(a) for a in rest)}</div>
  </div>
</section>
'''


def build():
    show_all = os.environ.get('JOURNAL_ALL') == '1'
    today = datetime.date.today()
    arts = sorted((parse(p) for p in ROOT.glob('[0-9]*.md')), key=lambda a: (a['date_obj'], a['num']), reverse=True)
    live = [a for a in arts if show_all or a['date_obj'] <= today]
    for a in arts:
        if a not in live:                                     # not out yet: no page
            for f in (PAGES / f'{a["slug"]}.html', ROOT.parent.parent / f'{a["slug"]}.html'):
                if f.exists(): f.unlink()
    for a in live:
        others = [o for o in live if o is not a]
        (PAGES / f'{a["slug"]}.html').write_text(article_page(a, others))
    if live:
        (PAGES / 'journal.html').write_text(index_page(live))
    return ['journal.html'] + [f'{a["slug"]}.html' for a in live] if live else []


if __name__ == '__main__':
    print(build())
