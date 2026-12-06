#!/usr/bin/env python3
"""Refresh data/publications.json from the YTU Avesis profile.

    python3 tools/fetch_avesis.py      # writes data/publications.json
    python3 tools/build.py             # puts the list into index.html

Categories and author lists come from the Turkish pages, titles and venue
strings from the English ones. Avesis shortens long author lists with
"et al."; those are completed from each page's citation_author metadata.
Only the Python standard library is used.
"""
import datetime
import html
import http.cookiejar
import json
import re
import sys
import time
import urllib.request
from pathlib import Path

BASE = "https://avesis.yildiz.edu.tr"
PROFILE = "cemali"
OUT = Path(__file__).resolve().parent.parent / "data" / "publications.json"

# Spelling used on the site for the owner's name.
OWN_NAME = "Altuntas C."
OWN_VARIANTS = re.compile(r"^alt[uü]nta[sş]\s+c\.?$", re.IGNORECASE)

# Avesis stores some journal names in capitals or in several spellings.
JOURNALS = {
    "GPS SOLUTIONS": "GPS Solutions",
    "Gps Solutions": "GPS Solutions",
    "INTERNATIONAL JOURNAL OF ENGINEERING AND GEOSCIENCES": "International Journal of Engineering and Geosciences",
    "MARINE GEODESY AN INTERNATIONAL JOURNAL OF OCEAN SURVEYS, MAPPING AND SENSING": "Marine Geodesy",
    "GEOCHEMISTRY, GEOPHYSICS, GEOSYSTEMS": "Geochemistry, Geophysics, Geosystems",
    "INTERNATIONAL JOURNAL OF REMOTE SENSING": "International Journal of Remote Sensing",
    "IEEE TRANSACTIONS ON GEOSCIENCE AND REMOTE SENSING": "IEEE Transactions on Geoscience and Remote Sensing",
    "EARTH SCIENCES RESEARCH JOURNAL": "Earth Sciences Research Journal",
    "GEOMATIK": "Geomatik",
    "Jeodezi ve jeoinformasyon dergisi (Online)": "Jeodezi ve Jeoinformasyon Dergisi",
}

# Hand corrections, keyed by the Avesis publication id.
TITLE_FIXES = {
    "4a79371f-d94e-42b1-8a28-0d644c8cad9d": "Estimation performance of soil moisture with GPS-IR method",
    "ea9d84de-4d94-49c6-9575-7598e7d52b1f": "A Research on 3D Modeling Facilities based on Instant-NeRF",
}
# The owner's role where it is not authorship, keyed by the Avesis publication id.
ROLES = {
    "4cdad46f-dec2-45ee-96e9-689d41567c69": "Translator",  # Arap Freud
}
# Entries recorded twice on Avesis.
SKIP = {"186cbdec-afdb-4f8c-a961-311f18de1b14"}


class Client:
    def __init__(self, english):
        self.jar = http.cookiejar.CookieJar()
        self.opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(self.jar))
        self.opener.addheaders = [("User-Agent", "Mozilla/5.0 (publication list updater)")]
        if english:
            self.get("/home/changeculture?lang=en")

    def get(self, path):
        for attempt in range(3):
            try:
                with self.opener.open(BASE + path, timeout=30) as response:
                    return response.read().decode("utf-8", "replace")
            except OSError as error:
                if attempt == 2:
                    raise
                print(f"  retry {path}: {error}", file=sys.stderr)
                time.sleep(2)
        return ""


def meta(page, name):
    return [html.unescape(v).strip() for v in re.findall(rf'<meta name="{re.escape(name)}" content="([^"]*)"', page)]


def summary(page):
    m = re.search(r'<p class="mb-xlg">\s*(.*?)\s*</p>', page, re.S)
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", m.group(1)))).strip() if m else ""


def abbreviate(full):
    """'Doğan, Ali Hasan' -> 'Doğan A. H.'"""
    if "," not in full:
        return full
    surname, given = [x.strip() for x in full.split(",", 1)]
    initials = " ".join(p[0] + "." for p in re.split(r"[\s-]+", given) if p)
    return f"{surname} {initials}".strip()


def author_list(page):
    bib = (meta(page, "DCTERMS.bibliographicCitation") or [""])[0]
    cut = bib.find(", '")
    authors = [a.strip() for a in bib[:cut].split("., ")] if cut > 0 else []
    authors = [a if a.endswith(".") else a + "." for a in authors if a]
    full = [abbreviate(a) for a in meta(page, "citation_author")]
    if authors and authors[-1].lower().startswith("et al"):
        authors = authors[:-1]
    if len(full) > len(authors):
        authors += full[len(authors):]
    if not authors:
        authors = full or [OWN_NAME]
    return [OWN_NAME if OWN_VARIANTS.match(a) else a for a in authors]


def complete_initials(pubs):
    """Metadata gives 'Doğan A.' where the citation line says 'Doğan A. H.': use the longest known form."""
    known = {}
    for pub in pubs:
        for name in pub["authors"]:
            key = name.split(".")[0]  # surname + first initial
            if len(name) > len(known.get(key, "")):
                known[key] = name
    for pub in pubs:
        pub["authors"] = [known.get(n.split(".")[0], n) if n.count(".") == 1 else n for n in pub["authors"]]


def main():
    tr, en = Client(False), Client(True)
    listing = tr.get(f"/{PROFILE}/yayinlar")
    conf_at = listing.find("Hakemli Bilimsel Toplantılarda")
    book_at = listing.find(">Kitaplar<")
    if conf_at < 0 or book_at < 0:
        raise SystemExit("Avesis page layout changed: section headings not found")

    order, seen = [], set()
    for m in re.finditer(r'href="(/yayin/([0-9a-f-]{36})/[^"]*)"', listing):
        path, pid = m.group(1), m.group(2)
        if pid in seen or pid in SKIP:
            continue
        seen.add(pid)
        pos = m.start()
        order.append((pid, path, "journal" if pos < conf_at else "conference" if pos < book_at else "book"))

    journals, conferences, books = [], [], []
    for n, (pid, path, kind) in enumerate(order, 1):
        print(f"[{n}/{len(order)}] {pid}", file=sys.stderr)
        page_tr = tr.get(path)
        page_en = en.get(path)
        title = TITLE_FIXES.get(pid) or (meta(page_en, "citation_title") or meta(page_en, "DC.title") or [""])[0]
        authors = author_list(page_tr)
        doi = (meta(page_tr, "citation_doi") or [""])[0]
        link = next((u for u in meta(page_tr, "citation_link") + meta(page_tr, "DC.identifier")
                     if u.startswith("http") and "avesis" not in u), "")
        url = f"https://doi.org/{doi}" if doi else link
        text = summary(page_en)

        if kind == "journal":
            m = re.match(r"(.*?)(?:, vol\.(\S+?))?(?:, no\.(\S+?))?(?:, pp\.(\S+?))?, (\d{4}) \(.*\)$", text)
            if not m:
                print(f"  could not parse: {text}", file=sys.stderr)
                continue
            venue, vol, no, pages, year = m.groups()
            journals.append(dict(title=title, authors=authors, journal=JOURNALS.get(venue, venue),
                                 volume=vol, issue=no, pages=pages, year=int(year), url=url))
        elif kind == "conference":
            m = re.match(r"(.*?), pp\.(\S+?), \((.*)\)$", text)
            if not m:
                print(f"  could not parse: {text}", file=sys.stderr)
                continue
            event, pages, kind_text = m.groups()
            conferences.append(dict(title=title, authors=authors, event=event, pages=pages,
                                    year=int(re.findall(r"\d{4}", event)[-1]),
                                    type={"Summary Text": "Abstract", "Full Text": "Full Paper"}.get(kind_text, kind_text),
                                    url=url))
        else:
            m = re.match(r"(.*?), (.*?), (\d{4})$", text)
            if not m:
                print(f"  could not parse: {text}", file=sys.stderr)
                continue
            book = dict(title=title, authors=authors, publisher=m.group(1), city=m.group(2),
                        year=int(m.group(3)), url=url)
            if pid in ROLES:
                book["role"] = ROLES[pid]
            books.append(book)

    complete_initials(journals + conferences + books)
    data = {
        "source": f"{BASE}/{PROFILE}/yayinlar",
        "last_updated": datetime.date.today().isoformat(),
        "journal_articles": journals,
        "conference_papers": conferences,
        "books": books,
    }
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"wrote {OUT}: {len(journals)} journal articles, {len(conferences)} conference papers, {len(books)} books")


if __name__ == "__main__":
    main()
