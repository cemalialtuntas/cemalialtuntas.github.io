#!/usr/bin/env python3
"""Build the blog from the Markdown files in posts/.

    pip install -r tools/requirements-blog.txt
    python3 tools/build_blog.py

Writes blog/index.html, one blog/<slug>/index.html per post and blog/feed.xml.
On GitHub this runs by itself after every push that changes posts/
(.github/workflows/build-blog.yml).

A post is posts/YYYY-MM-DD-slug.md and starts with a header:

    ---
    title: How a reflection measures antenna height
    summary: One sentence for the list of posts and for link previews.
    ---

The date and the address come from the file name. Add "draft: true" to the
header to keep a post off the site, and "order: 2" to put a post above an
earlier one from the same day. Files starting with "_" are ignored.
Equations are written as $...$ (inline) and $$...$$ (display) and drawn with
KaTeX, which is loaded only on posts that contain one.
"""
import datetime
import email.utils
import re
import shutil
import sys
from pathlib import Path

import markdown

sys.path.insert(0, str(Path(__file__).resolve().parent))
import common  # noqa: E402  (tools/common.py)
from common import esc  # noqa: E402

ROOT = common.ROOT
POSTS = ROOT / "posts"
OUT = ROOT / "blog"
NAME = re.compile(r"^(\d{4}-\d{2}-\d{2})-([a-z0-9]+(?:-[a-z0-9]+)*)\.md$")

BLOG_TITLE = "Blog | Cemali Altuntas"
BLOG_DESCRIPTION = "Notes on GNSS, reflectometry and research software by Cemali Altuntas."

KATEX_HEAD = """
  <link rel="stylesheet" href="/assets/katex/katex.min.css">
  <script src="/assets/katex/katex.min.js" defer></script>
  <script src="/assets/katex/contrib/auto-render.min.js" defer></script>"""


def convert(text):
    md = markdown.Markdown(extensions=[
        "extra",                 # tables, fenced code, footnotes, attribute lists
        "sane_lists",
        "toc",                   # ids on headings, so sections can be linked
        "pymdownx.arithmatex",   # keeps $...$ and $$...$$ away from Markdown
    ], extension_configs={
        "toc": {"permalink": False},
        "pymdownx.arithmatex": {"generic": True},
    })
    body = md.convert(text)
    body = re.sub(r"<img (?![^>]*loading=)", '<img loading="lazy" decoding="async" ', body)
    return version_assets(link_images(body))


def version_assets(body):
    """Add a content hash to local image links, so a changed figure is not served from a stale cache."""
    def repl(m):
        path = ROOT / m.group(2).lstrip("/")
        if not path.is_file():
            return m.group(0)
        return f'{m.group(1)}{m.group(2)}?v={common.asset_hash(m.group(2).lstrip("/"))}"'
    return re.sub(r'((?:src|href)=")(/assets/[^"?]+\.(?:svg|png|jpe?g|webp|gif))"', repl, body)


def link_images(body):
    """Wrap each image in a link to the file, so a click shows it full size
    (js/main.js opens it over the page; without JavaScript the file opens)."""
    out, last = [], 0
    for m in re.finditer(r"<img [^>]*?src=\"([^\"]+)\"[^>]*>", body):
        before = body[:m.start()]
        if before.rfind("<a ") > before.rfind("</a>"):
            continue  # already inside a link
        out.append(body[last:m.start()])
        out.append(f'<a class="zoom" href="{m.group(1)}">{m.group(0)}</a>')
        last = m.end()
    out.append(body[last:])
    return "".join(out)


def read_post(path):
    m = NAME.match(path.name)
    if not m:
        raise SystemExit(f"{path.name}: name must be YYYY-MM-DD-slug.md (lower-case letters, digits, hyphens)")
    raw = path.read_text(encoding="utf-8")
    head = re.match(r"^---\s*\n(.*?)\n---\s*\n", raw, re.S)
    if not head:
        raise SystemExit(f"{path.name}: the post must start with a --- header ---")
    meta = {}
    for line in head.group(1).splitlines():
        if line.strip():
            key, _, value = line.partition(":")
            meta[key.strip().lower()] = value.strip()
    for key in ("title", "summary"):
        if not meta.get(key):
            raise SystemExit(f"{path.name}: the header needs a '{key}:' line")
    text = raw[head.end():]
    date = datetime.date.fromisoformat(m.group(1))
    return dict(
        slug=m.group(2), date=date, title=meta["title"], summary=meta["summary"],
        draft=meta.get("draft", "").lower() in ("true", "yes"),
        order=int(meta.get("order") or 0),
        html=convert(text), minutes=max(1, round(len(re.findall(r"\w+", text)) / 200)),
    )


def nice_date(date):
    return date.strftime("%-d %B %Y")


# Interactive blocks a post can contain, and what each needs in the page head.
# The map is the one part of the site that loads from elsewhere: OpenStreetMap tiles.
WIDGETS = {
    'class="fresnel-map"': lambda: (
        '\n  <link rel="stylesheet" href="/assets/leaflet/leaflet.css">'
        '\n  <script src="/assets/leaflet/leaflet.js" defer></script>'
        f'\n  <script src="/js/fresnel-map.js?v={common.asset_hash("js/fresnel-map.js")}" defer></script>'),
    'class="cn0-widget"': lambda: (
        f'\n  <script src="/js/cn0-widgets.js?v={common.asset_hash("js/cn0-widgets.js")}" defer></script>'),
}


def post_page(post):
    has_math = 'class="arithmatex"' in post["html"]
    widgets = "".join(head() for marker, head in WIDGETS.items() if marker in post["html"])
    body = f"""    <article class="sec post">
      <p class="sec-label mono"><a href="/blog/"><span>~</span> / blog</a></p>
      <div class="sec-body">
        <header class="post-head">
          <p class="post-meta mono"><time datetime="{post["date"].isoformat()}">{nice_date(post["date"])}</time> · {post["minutes"]} min read</p>
          <h1 class="page-title">{esc(post["title"])}</h1>
          <p class="sec-intro">{esc(post["summary"])}</p>
        </header>
        <div class="prose">
{post["html"]}
        </div>
        <p class="post-back mono"><a href="/blog/">← all posts</a></p>
      </div>
    </article>"""
    return common.page(
        title=f'{post["title"]} | Cemali Altuntas', description=post["summary"],
        path=f'/blog/{post["slug"]}/', current="/blog/", body=body, og_type="article",
        head_extra=(KATEX_HEAD if has_math else "") + widgets + FEED_LINK)


FEED_LINK = '\n  <link rel="alternate" type="application/rss+xml" title="Cemali Altuntas: blog" href="/blog/feed.xml">'


def index_page(posts):
    intro = ('Notes on GNSS, reflectometry and research software: things I find out, build or get wrong first. '
             '<a class="ext" href="/blog/feed.xml">rss ↗</a>')
    body = [common.page_head("blog", "Blog", intro)]
    if posts:
        rows = "\n".join(
            f'          <li><time class="mono" datetime="{p["date"].isoformat()}">{p["date"].isoformat()}</time>'
            f'<div><h2><a href="/blog/{p["slug"]}/">{esc(p["title"])}</a></h2><p>{esc(p["summary"])}</p></div></li>'
            for p in posts)
        list_html = f'        <ol class="post-list">\n{rows}\n        </ol>'
    else:
        list_html = """        <div class="soon">
          <p>The first posts are on their way.</p>
          <p class="soon-note mono">// no posts yet. Unlike my data, this gap will not be filled by interpolation.</p>
        </div>"""
    body.append(f"""    <section class="sec">
      <h2 class="sec-label mono"><span>01</span> / posts</h2>
      <div class="sec-body">
{list_html}
      </div>
    </section>""")
    return common.page(title=BLOG_TITLE, description=BLOG_DESCRIPTION, path="/blog/",
                       current="/blog/", body="\n\n".join(body), head_extra=FEED_LINK)


def feed(posts):
    items = "".join(f"""
    <item>
      <title>{esc(p["title"])}</title>
      <link>{common.SITE}/blog/{p["slug"]}/</link>
      <guid>{common.SITE}/blog/{p["slug"]}/</guid>
      <pubDate>{email.utils.format_datetime(datetime.datetime.combine(p["date"], datetime.time(12), datetime.timezone.utc))}</pubDate>
      <description>{esc(p["summary"])}</description>
    </item>""" for p in posts)
    return f"""<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Cemali Altuntas: blog</title>
    <link>{common.SITE}/blog/</link>
    <description>{esc(BLOG_DESCRIPTION)}</description>
    <language>en</language>{items}
  </channel>
</rss>
"""


def main(posts_dir=POSTS):
    sources = sorted(p for p in posts_dir.glob("*.md") if not p.name.startswith("_")) if posts_dir.exists() else []
    posts = [p for p in map(read_post, sources) if not p["draft"]]
    posts.sort(key=lambda p: (p["date"], p["order"]), reverse=True)  # order: later posts of the same day first
    slugs = [p["slug"] for p in posts]
    if len(slugs) != len(set(slugs)):
        raise SystemExit("two posts have the same slug")

    OUT.mkdir(exist_ok=True)
    # remove pages of posts that were deleted, renamed or turned back into drafts
    for folder in OUT.iterdir():
        if folder.is_dir() and folder.name not in slugs and (folder / "index.html").exists():
            shutil.rmtree(folder)
    for post in posts:
        (OUT / post["slug"]).mkdir(exist_ok=True)
        (OUT / post["slug"] / "index.html").write_text(post_page(post), encoding="utf-8")
    (OUT / "index.html").write_text(index_page(posts), encoding="utf-8")
    (OUT / "feed.xml").write_text(feed(posts), encoding="utf-8")
    print(f"blog: {len(posts)} posts")


if __name__ == "__main__":
    main(Path(sys.argv[1]) if len(sys.argv) > 1 else POSTS)
