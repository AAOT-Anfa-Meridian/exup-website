"""Builds the v3 pages (index, story, problem, trust) from v3/pages/*.html.
Run from the repo root:  python3 v3/build.py"""
import pathlib, re, os
os.chdir(pathlib.Path(__file__).resolve().parent.parent)
V = pathlib.Path('v3')
head, chrome, foot = (V / 'head.html').read_text(), (V / 'chrome.html').read_text(), (V / 'foot.html').read_text()
LOGO = pathlib.Path('src/logo_d.txt').read_text().strip()
for page in sorted((V / 'pages').glob('*.html')):
    body = page.read_text()
    meta = dict(re.findall(r'<!--\s*(\w+):\s*(.*?)\s*-->', body.split('\n\n', 1)[0]))
    body = re.sub(r'^(<!--.*?-->\s*)+', '', body, flags=re.S)
    extra = ''.join(f'<script src="{s.strip()}"></script>\n' for s in meta.get('JS', '').split(',') if s.strip())
    extra += ''.join(f'<script type="module" src="{s.strip()}"></script>\n' for s in meta.get('MODULE', '').split(',') if s.strip())
    html = (head.replace('{{TITLE}}', meta['TITLE']).replace('{{DESC}}', meta.get('DESC', ''))
            + f'<body class="{meta.get("BODY","")}" data-theme="{meta.get("THEME","night")}" data-page="{meta.get("PAGE","")}">\n'
            + chrome.replace('{{LOGO_D}}', LOGO).replace('{{FROM}}', meta.get('FROM', 'Monaco'))
            + '<main id="main">\n' + body + '\n</main>\n'
            + foot.replace('{{EXTRA_JS}}', extra))
    out = pathlib.Path(page.name)
    out.write_text(html)
    print(out, len(html) // 1024, 'KB')
