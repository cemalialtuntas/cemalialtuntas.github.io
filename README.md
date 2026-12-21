# cemalialtuntas.github.io

Personal academic website of Cemali Altuntas, PhD, served by GitHub Pages from the `main` branch.

The site is plain HTML, CSS and JavaScript with no external requests: no web fonts, no icon CDN, no frameworks. It has three parts: the home page, the videos page and the blog. The one exception is the interactive map in blog posts, which loads OpenStreetMap tiles when it scrolls into view.

## Layout

| Path | What it is |
|---|---|
| `index.html` | The home page. Edit text here by hand. Blocks between `<!-- build:NAME -->` and `<!-- /build:NAME -->` are generated, so do not edit them. |
| `videos/index.html` | The videos page, written by `tools/build.py`. Do not edit. |
| `posts/` | Blog posts in Markdown. `posts/_template.md` shows the format. |
| `blog/` | The blog pages and RSS feed, written from `posts/` by `tools/build_blog.py`. Do not edit. |
| `css/style.css` | All styles. Colours and timing are set as variables at the top. |
| `js/main.js` | Hero figure rotation, the mobile menu, publication tabs and search, and equations on blog posts. |
| `data/publications.json` | The publication list. |
| `data/videos.json` | The GNSS Nerd series (edited by hand) and their episodes (updated by `tools/fetch_youtube.py`). |
| `tools/build.py` | Writes the figures, icons, menu, publication list and latest episodes into `index.html`, and writes `videos/index.html`. |
| `tools/build_blog.py` | Writes `blog/` from `posts/`. Needs the packages in `tools/requirements-blog.txt`. |
| `tools/common.py` | The menu and page frame shared by all pages. The menu entries are in `NAV`. |
| `tools/fetch_avesis.py` | Rebuilds `data/publications.json` from the YTU Avesis profile. |
| `tools/fetch_youtube.py` | Updates `data/videos.json` and the thumbnails in `assets/videos/` from the YouTube channel. |
| `js/fresnel-map.js` | The interactive Fresnel zone map for blog posts. Loaded only on posts that contain one. |
| `js/cn0-widgets.js` | Interactive figures of the C/N0 post (bandwidth, link budget, estimator, phasor). Loaded only on posts that contain one. |
| `assets/` | Portrait (WebP with a JPEG fallback), favicon, video thumbnails (`videos/`), blog images (`blog/`), KaTeX for equations (`katex/`, MIT License) and Leaflet for maps (`leaflet/`, BSD 2-Clause License). |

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

Only videos whose title ends with `| <series> SxxEyy` are listed, for example `| GNSS-IR S01E04`. A new series is added to `series` in `data/videos.json` with an id, the name used in the video titles and a one-line description. The home page shows the latest three episodes of each series; the videos page shows all of them. Cards open the episode on YouTube.

## Writing a blog post

1. Copy `posts/_template.md` to `posts/YYYY-MM-DD-short-name.md`, for example `posts/2027-01-15-reflector-height.md`. This can be done on github.com: open `posts/`, then Add file, Create new file.
2. Fill in `title` and `summary`, remove the `draft: true` line and write the post in Markdown. Equations are written as `$...$` and `$$...$$`. Images go in `assets/blog/`.
3. Commit to `main`. `.github/workflows/build-blog.yml` writes the pages and the RSS feed and publishes them a minute or two later.

Images in a post open full size on click. A Fresnel zone map is placed with a line of HTML in the Markdown, for example `<div class="fresnel-map" data-lat="40.9629" data-lon="29.0589" data-h="4.37"></div>` (optional: `data-az-from`, `data-az-to`, `data-az-step` in degrees). The C/N0 figures are placed the same way, with `<div class="cn0-widget" data-widget="bandwidth"></div>` (or `link-budget`, `estimator`, `phasor`).

The date and the address (`/blog/short-name/`) come from the file name. To see a post before it is public, build it locally:

```bash
pip install -r tools/requirements-blog.txt
```

```bash
python3 tools/build_blog.py
```

## Changing the hero

The three figures and their texts are in the hero section of `index.html`. Each `.lead` paragraph and each `.fig` figure share a `data-slide` number, and they change together. The figures themselves are drawn in `tools/build.py`. The time per slide is `--slide-ms` in `css/style.css`.
