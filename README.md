# cemalialtuntas.github.io

Personal academic website of Cemali Altuntas, PhD, served by GitHub Pages from the `main` branch.

The site is plain HTML, CSS and JavaScript with no external requests: no web fonts, no icon CDN, no frameworks.

## Layout

| Path | What it is |
|---|---|
| `index.html` | The page. Edit text here by hand. Blocks between `<!-- build:NAME -->` and `<!-- /build:NAME -->` are generated, so do not edit them. |
| `css/style.css` | All styles. Colours and timing are set as variables at the top. |
| `js/main.js` | Hero figure rotation, the mobile menu, publication tabs and search, and click-to-play videos. |
| `data/publications.json` | The publication list. |
| `data/videos.json` | The GNSS Nerd videos shown under each series. |
| `tools/build.py` | Writes the figures, icons and publication list into `index.html`. |
| `tools/fetch_avesis.py` | Rebuilds `data/publications.json` from the YTU Avesis profile. |
| `tools/fetch_youtube.py` | Updates `data/videos.json` and the thumbnails in `assets/videos/` from the YouTube channel. |
| `assets/` | Portrait (WebP with a JPEG fallback), favicon and video thumbnails. |

## Updating publications

```bash
python3 tools/fetch_avesis.py
```

```bash
python3 tools/build.py
```

Then commit and push. Both scripts need only Python 3 and its standard library. To fix a single entry by hand, edit `data/publications.json` and run only `tools/build.py`.

## Updating videos

This runs by itself: `.github/workflows/update-videos.yml` checks the channel on Mondays and Thursdays at 16:00 UTC and commits only when there is a new episode. It can also be started by hand from the Actions tab (Update videos, Run workflow). To run it locally:

```bash
python3 tools/fetch_youtube.py
```

```bash
python3 tools/build.py
```

Only videos whose title ends with `| <series> SxxEyy` are listed, for example `| GNSS-IR S01E04`. A new series needs a name in `SERIES` in `tools/fetch_youtube.py` and a `<!-- build:videos-NAME -->` block in `index.html`. A video is played only after a click, from youtube-nocookie.com; until then the page loads only the local thumbnail.

## Changing the hero

The three figures and their texts are in the hero section of `index.html`. Each `.lead` paragraph and each `.fig` figure share a `data-slide` number, and they change together. The figures themselves are drawn in `tools/build.py`. The time per slide is `--slide-ms` in `css/style.css`.
