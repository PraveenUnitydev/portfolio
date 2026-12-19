# Praveen Krishna — portfolio

Static site, no build step. Open `index.html` or run `python START-SERVER.py` (or `node START-SERVER.js`) and visit the printed address.

```
index.html          all content
css/style.css       design tokens at the top, then components
js/hero-scene.js    the wireframe scene in the hero: vehicle, factory, robot arm, maths surface, headset, controller (three.js, no model files)
js/ui.js            mobile menu and current-section highlight
js/i18n.js          language switcher: English, German, Japanese, Chinese, French
js/translations.js  the non-English text, keyed by the data-i18n attributes in index.html
favicon.svg         the PK mark, also used (inline) in the nav
js/vendor/          three.js r128, self-hosted
fonts/              Archivo, IBM Plex Sans, IBM Plex Mono (self-hosted)
```

## Editing content

- **Projects** are `<article class="sheet">` blocks in `index.html`. The three cells at the bottom (`For`, `Built with`, `Result`) are the title block. Put key figures in `<b>` so they show in red.
- **Skills** are rows in the `<dl class="spec">` list.
- **Experience** entries are `<article class="job">` blocks.

## Swapping a project drawing for a real screenshot

Each project's `.art` box holds an inline SVG drawing. To use a screenshot instead, put the image in `images/projects/` and replace the SVG:

```html
<div class="art"><img src="images/projects/factory-layout.jpg" alt="Factory Layout Visualizer showing …"></div>
```

## Publishing

GitHub Pages: Settings → Pages → deploy from `main`, root folder. Everything uses relative paths, so it also works from a sub-path or any static host.
