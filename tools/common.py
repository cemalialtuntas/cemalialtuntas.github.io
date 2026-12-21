"""Parts shared by every page: menu, page frame and asset URLs.

Used by tools/build.py (home and videos pages) and tools/build_blog.py (blog).
Only the Python standard library is used.
"""
import hashlib
import html
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = "https://cemalialtuntas.github.io"
ASSETS = ("css/style.css", "js/main.js", "js/fresnel-map.js", "js/cn0-widgets.js")

# Menu entries: a "#..." target is a section of the home page, a "/..." target is a page.
NAV = [
    ("About", "#about"),
    ("Research", "#research"),
    ("Collaborate", "#collaborate"),
    ("Software", "#software"),
    ("Publications", "#publications"),
    ("Videos", "/videos/"),
    ("Blog", "/blog/"),
    ("Contact", "#contact"),
]


def esc(text):
    return html.escape(str(text), quote=True)


def asset_hash(asset):
    return hashlib.sha1((ROOT / asset).read_bytes()).hexdigest()[:8]


def bust_cache(text):
    """Give the CSS and JS links a content hash, so GitHub Pages' 10-minute cache
    cannot pair a new page with an old script or style sheet."""
    for asset in ASSETS:
        text = re.sub(rf'{re.escape(asset)}(\?v=[0-9a-f]+)?"', f'{asset}?v={asset_hash(asset)}"', text)
    return text


def nav_links(current=None, home=True):
    """Menu links. On the home page sections are '#about'; elsewhere '/#about'."""
    out = []
    for label, target in NAV:
        href = target if (home or not target.startswith("#")) else "/" + target
        attrs = ' class="is-current" aria-current="page"' if target == current else ""
        out.append(f'<a href="{href}"{attrs}>{label}</a>')
    return "\n      ".join(out)


def page(*, title, description, path, body, current=None, head_extra="", og_type="website"):
    """A complete page outside the home page. `path` is the URL path, e.g. '/videos/'."""
    url = SITE + path
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{esc(title)}</title>
  <meta name="description" content="{esc(description)}">
  <meta name="author" content="Cemali Altuntas">
  <meta name="theme-color" content="#0d1014">
  <meta name="color-scheme" content="dark">
  <link rel="canonical" href="{url}">

  <meta property="og:type" content="{og_type}">
  <meta property="og:title" content="{esc(title)}">
  <meta property="og:description" content="{esc(description)}">
  <meta property="og:url" content="{url}">
  <meta property="og:image" content="{SITE}/assets/profile.jpg">
  <meta name="twitter:card" content="summary">

  <link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/css/style.css?v={asset_hash('css/style.css')}">
  <script src="/js/main.js?v={asset_hash('js/main.js')}" defer></script>{head_extra}
</head>
<body>
  <header class="top" id="top">
    <a class="brand" href="/">Cemali Altuntas</a>
    <button class="menu-toggle" aria-expanded="false" aria-controls="menu" aria-label="Open menu"><span></span><span></span></button>
    <nav id="menu" class="menu" aria-label="Sections">
      {nav_links(current, home=False)}
    </nav>
    <span class="coords mono" aria-hidden="true">41.025°N 28.890°E</span>
  </header>

  <main id="main">
{body}
  </main>

  <footer class="foot mono">
    <span>© <span id="year">2026</span> Cemali Altuntas</span>
    <a href="#top">END OF FILE ↑</a>
  </footer>
</body>
</html>
"""


def page_head(label, title, intro_html):
    """The first block of a page: section label on the left, title and intro on the right."""
    return f"""    <section class="sec page-head">
      <p class="sec-label mono"><span>~</span> / {esc(label)}</p>
      <div class="sec-body">
        <h1 class="page-title">{esc(title)}</h1>
        <p class="sec-intro">{intro_html}</p>
      </div>
    </section>"""
