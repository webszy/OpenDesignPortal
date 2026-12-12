# Icon

`odp-icon` renders a local SVG. From a top-level screen, load `../assets/components/v/1/styles.css` and `../assets/components/v/1/index.js` as a module. See `preview/components/v/1/icon.html` for the full set.

```html
<odp-icon name="search" size="20"></odp-icon>
<odp-icon name="settings" aria-label="Settings" color="var(--odp-primary)" stroke-width="2"></odp-icon>
```

- **Attributes and properties** — `name` and `size` reflect to `.name` and `.size` as strings. A positive `size` sets the SVG height in CSS pixels and preserves its aspect ratio. `color` accepts a CSS color. `stroke-width` is a positive number in SVG units. Use `class` for local overrides.
- **Content and variants** — Choose a shape from `paths.js`. It contains trusted local SVG fragments. The component owns its children and never interprets `name` as a URL or markup. Add only reviewed SVG geometry using `currentColor`.
- **States and accessibility** — Decorative by default. A nonempty `aria-label` exposes an image with that name. For an action, label the surrounding button. An unrecognized name shows a question mark and sets `data-unknown`.
- **Tokens** — Override `--odp-icon-size`, `--odp-icon-color` and `--odp-icon-stroke`. Explicit attributes take priority. The default color follows the surrounding text.
- **Methods and events** — Standard element methods only. No custom events.
