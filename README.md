# cemalialtuntas.github.io

Personal academic website of Cemali Altuntas, PhD, served by GitHub Pages from the `main` branch.

The site is plain HTML, CSS and JavaScript with no external requests: no web fonts, no icon CDN, no frameworks.

## Layout

| Path | What it is |
|---|---|
| `index.html` | The page. Edit text here by hand. Blocks between `<!-- build:NAME -->` and `<!-- /build:NAME -->` are generated, so do not edit them. |
| `css/style.css` | All styles. Colours and timing are set as variables at the top. |
| `js/main.js` | Hero figure rotation, the mobile menu, and publication tabs and search. |
| `data/publications.json` | The publication list. |
| `tools/build.py` | Writes the figures, icons and publication list into `index.html`. |
| `tools/fetch_avesis.py` | Rebuilds `data/publications.json` from the YTU Avesis profile. |
| `assets/` | Portrait (WebP with a JPEG fallback) and favicon. |

## Updating publications

```bash
python3 tools/fetch_avesis.py
```

```bash
python3 tools/build.py
```

Then commit and push. Both scripts need only Python 3 and its standard library. To fix a single entry by hand, edit `data/publications.json` and run only `tools/build.py`.

## Changing the hero

The three figures and their texts are in the hero section of `index.html`. Each `.lead` paragraph and each `.fig` figure share a `data-slide` number, and they change together. The figures themselves are drawn in `tools/build.py`. The time per slide is `--slide-ms` in `css/style.css`.
