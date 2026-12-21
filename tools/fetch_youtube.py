#!/usr/bin/env python3
"""Refresh data/videos.json and the thumbnails from the GNSS Nerd YouTube channel.

    python3 tools/fetch_youtube.py     # updates data/videos.json, saves new thumbnails
    python3 tools/build.py             # puts the videos into index.html

Only videos whose title ends with "| <series> SxxEyy" for a known series are
kept, so Shorts and other uploads are left out. The channel feed lists only
the latest uploads; entries already in data/videos.json are kept.
Only the Python standard library is used.
"""
import datetime
import html
import json
import re
import sys
import urllib.error
import urllib.request
from pathlib import Path

CHANNEL = "https://www.youtube.com/@gnssnerd"
CHANNEL_ID = "UCYTvYt91qAgLl4oY3Xdqz_g"
FEED = f"https://www.youtube.com/feeds/videos.xml?channel_id={CHANNEL_ID}"

# Series name in the video title -> the name used in index.html markers (build:videos-NAME).
SERIES = {
    "How GNSS Works": "how-gnss-works",
    "GNSS-IR": "gnss-ir",
}

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "videos.json"
THUMBS = ROOT / "assets" / "videos"
TITLE = re.compile(r"^(?P<title>.*?)\s*\|\s*(?P<series>.+?)\s+S(?P<season>\d+)E(?P<episode>\d+)\s*$")


def get(url):
    request = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (video list updater)"})
    with urllib.request.urlopen(request, timeout=30) as response:
        return response.read()


def save_thumbnail(video_id):
    path = THUMBS / f"{video_id}.jpg"
    if path.exists():
        return
    for size in ("sddefault", "hqdefault"):
        try:
            path.write_bytes(get(f"https://i.ytimg.com/vi/{video_id}/{size}.jpg"))
            print(f"  thumbnail {path.relative_to(ROOT)} ({size})", file=sys.stderr)
            return
        except urllib.error.HTTPError:
            continue
    print(f"  no thumbnail for {video_id}", file=sys.stderr)


def main():
    feed = get(FEED).decode("utf-8")
    previous = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {}
    videos = {v["id"]: v for v in previous.get("videos", [])}

    for entry in re.findall(r"<entry>(.*?)</entry>", feed, re.S):
        video_id = re.search(r"<yt:videoId>(.*?)</yt:videoId>", entry).group(1)
        full_title = html.unescape(re.search(r"<title>(.*?)</title>", entry, re.S).group(1)).strip()
        m = TITLE.match(full_title)
        if not m:
            continue  # Shorts and uploads outside a series
        if m["series"] not in SERIES:
            print(f"  unknown series, skipped: {full_title}", file=sys.stderr)
            continue
        videos[video_id] = dict(id=video_id, title=m["title"], series=SERIES[m["series"]],
                                season=int(m["season"]), episode=int(m["episode"]))

    THUMBS.mkdir(parents=True, exist_ok=True)
    for video_id in videos:
        save_thumbnail(video_id)

    listed = sorted(videos.values(), key=lambda v: (v["series"], v["season"], v["episode"]))
    if previous and listed == previous.get("videos"):
        print(f"no new videos: {len(listed)} listed")
        return  # leave the file untouched, so a scheduled run makes no commit
    data = {
        "channel": CHANNEL,
        "last_updated": datetime.date.today().isoformat(),
        "videos": listed,
    }
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"wrote {OUT}: {len(listed)} videos")


if __name__ == "__main__":
    main()
