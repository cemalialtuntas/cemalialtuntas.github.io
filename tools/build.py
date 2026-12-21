#!/usr/bin/env python3
"""Fill the generated parts of index.html.

index.html is both the source and the output: everything between
<!-- build:NAME --> and <!-- /build:NAME --> is regenerated, the rest is
edited by hand. Run after changing data/publications.json or data/videos.json:

    python3 tools/build.py
"""
import hashlib
import html
import json
import math
import random
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INDEX = ROOT / "index.html"
DATA = ROOT / "data" / "publications.json"
VIDEOS = ROOT / "data" / "videos.json"
ICONS = Path(__file__).resolve().parent / "icons.json"

OWN_NAME = re.compile(r"^alt[uü]nta[sş]\s+c\.?$", re.IGNORECASE)
MONO = "var(--mono)"

TABS = [
    ("journal_articles", "Journal articles"),
    ("conference_papers", "Conference papers"),
    ("books", "Books"),
]


def esc(text):
    return html.escape(str(text), quote=True)


# ---------------------------------------------------------------- figures

def polyline(points):
    return "M" + " L".join(f"{x:.1f},{y:.1f}" for x, y in points)


def figure_snr():
    """Detrended SNR oscillation with a couple of annotations."""
    rng = random.Random(11)
    w, h, pad = 640, 320, 44
    pts = []
    for i in range(380):
        x = i / 379
        y = math.exp(-1.5 * x) * math.sin(2 * math.pi * 7.2 * x + 0.4) + rng.gauss(0, 0.035)
        pts.append((pad + x * (w - 2 * pad), h / 2 - y * (h / 2 - 50)))
    ox, oy = pad + 0.63 * (w - 2 * pad), 52
    return f"""<svg viewBox="0 0 {w} {h}" role="img" aria-label="Detrended SNR oscillation of a reflected GNSS signal">
  <g class="axis"><line x1="{pad}" y1="{h - pad}" x2="{w - pad}" y2="{h - pad}"/><line x1="{pad}" y1="30" x2="{pad}" y2="{h - pad}"/></g>
  <line class="zero" x1="{pad}" y1="{h / 2}" x2="{w - pad}" y2="{h / 2}"/>
  <path class="trace draw" pathLength="1" d="{polyline(pts)}"/>
  <g class="note note-alert"><circle cx="{ox:.0f}" cy="{oy}" r="3.5"/><path d="M{ox + 8:.0f},{oy - 2} q30,-14 60,-4"/><text x="{ox + 72:.0f}" y="{oy + 3}">outlier · robustly ignored</text></g>
  <g class="note"><path d="M{pad + 96},{h - pad - 14} q-14,-4 -26,-22"/><text x="{pad + 100}" y="{h - pad - 10}">the sea, waving</text></g>
  <g class="label"><text x="{w - pad}" y="{h - 14}" text-anchor="end">sin(elevation)</text><text x="{pad + 6}" y="24">δSNR [V/V]</text></g>
</svg>"""


def figure_periodogram():
    """Lomb-Scargle periodogram with the answer and Reviewer 2."""
    rng = random.Random(5)
    w, h, pad = 640, 320, 44
    pts = []
    for i in range(300):
        x = i / 299
        hh = x * 10
        p = (math.exp(-((hh - 4.37) / 0.35) ** 2)
             + 0.22 * math.exp(-((hh - 7.6) / 0.25) ** 2)
             + 0.05 * abs(math.sin(9 * hh)) + rng.uniform(0, 0.025))
        pts.append((pad + x * (w - 2 * pad), h - pad - p * (h - 2 * pad - 30)))
    px = pad + 0.437 * (w - 2 * pad)
    sx = pad + 0.76 * (w - 2 * pad)
    ticks = "".join(
        f'<text x="{pad + k * (w - 2 * pad) / 5:.0f}" y="{h - pad + 18}" text-anchor="middle">{2 * k}</text>'
        for k in range(6))
    area = polyline(pts) + f" L{w - pad},{h - pad} L{pad},{h - pad} Z"
    return f"""<svg viewBox="0 0 {w} {h}" role="img" aria-label="Lomb-Scargle periodogram with a peak at 4.37 metres">
  <g class="axis"><line x1="{pad}" y1="{h - pad}" x2="{w - pad}" y2="{h - pad}"/><line x1="{pad}" y1="30" x2="{pad}" y2="{h - pad}"/></g>
  <g class="label">{ticks}</g>
  <path class="area" d="{area}"/>
  <path class="trace draw" pathLength="1" d="{polyline(pts)}"/>
  <g class="note note-accent"><line x1="{px:.0f}" y1="52" x2="{px:.0f}" y2="{h - pad}"/><text x="{px + 8:.0f}" y="58">h = 4.37 m ← the answer</text></g>
  <g class="note"><text x="{sx:.0f}" y="{h - pad - 70}" text-anchor="middle">Reviewer 2</text></g>
  <g class="label"><text x="{w - pad}" y="{h - 8}" text-anchor="end">reflector height [m]</text><text x="{pad + 6}" y="24">Lomb–Scargle power</text></g>
</svg>"""


def figure_rinex(counts):
    rows = [
        ("2.11", "OBSERVATION DATA", "RINEX VERSION / TYPE"),
        ("Cemali Altuntas, PhD", "", "MARKER NAME"),
        ("Research Assistant", "Yildiz Technical Univ.", "OBSERVER / AGENCY"),
        ("PhD 2026", "YTU Geomatic Eng.", "REC # / TYPE / VERS"),
        ("Brain v1, coffee-cooled", "", "ANT # / TYPE"),
        ("41.025N 28.890E", "Istanbul (mostly)", "APPROX POSITION"),
        ("GNSS-IR  sea level  snow", "soil moisture", "# / TYPES OF OBSERV"),
        (f"{counts['journal_articles']} articles",
         f"{counts['conference_papers']} papers  {counts['books']} book", "# OF OBSERVATIONS"),
        ("", "", "END OF HEADER"),
    ]
    out = []
    for i, (a, b, label) in enumerate(rows):
        out.append(f'<div class="rx-row" style="--i:{i}"><span>{esc(a)}</span><span>{esc(b)}</span><span>{esc(label)}</span></div>')
    return '<div class="rinex" role="img" aria-label="A RINEX-style header describing Cemali Altuntas">\n      ' + "\n      ".join(out) + "\n    </div>"


# ---------------------------------------------------------------- publications

def authors_html(authors, role=None):
    parts = []
    suffix = " (trans.)" if role == "Translator" else ""
    for name in authors:
        if OWN_NAME.match(name.strip()):
            parts.append(f"<b>{esc(name)}</b>{suffix}")
        else:
            parts.append(esc(name))
    return ", ".join(parts)


def side_html(pub):
    """Right-hand column: publication type for conference papers, plus the link."""
    bits = []
    if pub.get("role") == "Translator":
        bits.append("<span>translation</span>")
    if pub.get("type"):
        bits.append(f"<span>{esc(pub['type'].lower())}</span>")
    url = pub.get("url")
    if url:
        label = "doi ↗" if "doi.org/" in url else "link ↗"
        bits.append(f'<a href="{esc(url)}" target="_blank" rel="noopener" tabindex="-1">{label}</a>')
    return " ".join(bits)


def venue_long(pub):
    if pub.get("journal"):
        bits = [pub["journal"]]
        if pub.get("volume"):
            bits.append(f"vol. {pub['volume']}")
        if pub.get("issue"):
            bits.append(f"no. {pub['issue']}")
        if pub.get("pages"):
            bits.append(f"pp. {pub['pages']}")
        return ", ".join(bits)
    if pub.get("event"):
        return pub["event"] + (f", pp. {pub['pages']}" if pub.get("pages") else "")
    return ", ".join(x for x in (pub.get("publisher"), pub.get("city")) if x)


def publication_rows(data):
    lines = []
    for key, _ in TABS:
        items = sorted(data.get(key, []), key=lambda p: -p["year"])
        last_year = None
        for pub in items:
            if pub["year"] != last_year:
                lines.append(f'<li class="pub-year" data-type="{key}">{pub["year"]}</li>')
                last_year = pub["year"]
            title = esc(pub["title"])
            if pub.get("url"):
                title = f'<a href="{esc(pub["url"])}" target="_blank" rel="noopener">{title}</a>'
            lines.append(
                f'<li class="pub" data-type="{key}">'
                f'<div class="pub-main"><h3>{title}</h3>'
                f'<p class="pub-authors">{authors_html(pub.get("authors", []), pub.get("role"))}</p>'
                f'<p class="pub-venue">{esc(venue_long(pub))}</p></div>'
                f'<span class="pub-side mono">{side_html(pub)}</span></li>')
    return "\n          ".join(lines)


def publication_tabs(counts):
    out = []
    for i, (key, label) in enumerate(TABS):
        sel = "true" if i == 0 else "false"
        out.append(f'<button class="tab" role="tab" aria-selected="{sel}" data-type="{key}">{label} <span class="mono">{counts[key]}</span></button>')
    return "\n          ".join(out)


# ---------------------------------------------------------------- videos

def video_cards(videos):
    """Click-to-play cards: only the local thumbnail loads until a card is clicked."""
    out = []
    for v in videos:
        title = esc(v["title"])
        out.append(
            f'<a class="vid" href="https://www.youtube.com/watch?v={esc(v["id"])}" data-video="{esc(v["id"])}" target="_blank" rel="noopener">'
            f'<span class="vid-frame"><img src="assets/videos/{esc(v["id"])}.jpg" alt="" width="640" height="480" loading="lazy" decoding="async"></span>'
            f'<span class="vid-ep mono">S{v["season"]:02d}E{v["episode"]:02d}</span>'
            f'<span class="vid-title">{title}</span></a>')
    return "\n          ".join(out)


# ---------------------------------------------------------------- icons

def icon_sprite():
    icons = json.loads(ICONS.read_text(encoding="utf-8"))
    symbols = "".join(f'<symbol id="i-{k}" viewBox="{vb}"><path d="{d}"/></symbol>' for k, (vb, d) in icons.items())
    # Icons: Font Awesome Free 6.5.2, CC BY 4.0, https://fontawesome.com/license/free
    return f'<svg width="0" height="0" style="position:absolute" aria-hidden="true">{symbols}</svg>'


# ---------------------------------------------------------------- main

def replace_block(text, name, content):
    pattern = re.compile(rf"(<!-- build:{name} -->)(.*?)(<!-- /build:{name} -->)", re.S)
    if not pattern.search(text):
        raise SystemExit(f"marker build:{name} not found in index.html")
    return pattern.sub(lambda m: f"{m.group(1)}\n{content}\n{m.group(3)}", text)


def main():
    data = json.loads(DATA.read_text(encoding="utf-8"))
    counts = {key: len(data.get(key, [])) for key, _ in TABS}
    text = INDEX.read_text(encoding="utf-8")
    text = replace_block(text, "icons", icon_sprite())
    text = replace_block(text, "fig-snr", figure_snr())
    text = replace_block(text, "fig-rinex", figure_rinex(counts))
    text = replace_block(text, "fig-periodogram", figure_periodogram())
    text = replace_block(text, "pub-tabs", publication_tabs(counts))
    text = replace_block(text, "publications", publication_rows(data))
    videos = json.loads(VIDEOS.read_text(encoding="utf-8"))["videos"]
    for series in re.findall(r"<!-- build:videos-([a-z0-9-]+) -->", text):
        items = sorted((v for v in videos if v["series"] == series), key=lambda v: (v["season"], v["episode"]))
        text = replace_block(text, f"videos-{series}", video_cards(items))
    # Cache busting: GitHub Pages caches assets for 10 minutes, so a new
    # index.html could otherwise run against an old main.js or style.css.
    for asset in ("css/style.css", "js/main.js"):
        digest = hashlib.sha1((ROOT / asset).read_bytes()).hexdigest()[:8]
        text = re.sub(rf'{re.escape(asset)}(\?v=[0-9a-f]+)?"', f'{asset}?v={digest}"', text)
    for key, value in counts.items():
        text = re.sub(rf'(<span data-count="{key}">)\d+(</span>)', rf"\g<1>{value}\2", text)
    INDEX.write_text(text, encoding="utf-8")
    print("index.html updated:", ", ".join(f"{v} {k}" for k, v in counts.items()))


if __name__ == "__main__":
    main()
