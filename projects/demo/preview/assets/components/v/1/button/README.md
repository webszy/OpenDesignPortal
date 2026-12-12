# Button

`odp-button` wraps one native `button` for an action. From a top-level screen, load `../assets/components/v/1/styles.css` and `../assets/components/v/1/index.js` as a module. See `preview/components/v/1/button.html`.

```html
<odp-button id="save" icon="check" full-width>Save</odp-button>
<odp-button variant="outline" size="sm">Next <odp-icon name="next" size="16"></odp-icon></odp-button>
<odp-button variant="ghost" icon="search" aria-label="Search"></odp-button>
```

- **Attributes and properties** — `variant` / `.variant` supports `primary` (default), `secondary`, `outline`, `ghost`, `danger`. `size` / `.size` supports `sm`, `md` (default), `lg`. `disabled` / `.disabled`, `loading` / `.loading` and `full-width` are boolean attributes. Remove a boolean attribute to turn it off.
- **Content** — `icon` prepends a local icon. Place text and decorative `odp-icon` children in the desired order for custom leading or trailing icons. Avoid nested interactive elements. The control moves the supplied nodes into the native button.
- **States and accessibility** — Native hover, pressed, focus-visible, disabled and loading states. A busy control sets `aria-busy` and disables activation. Supply `aria-label` on icon-only buttons. Without text or a name on the host or icon, the control stays disabled.
- **Methods and events** — `focus(options)` and `click()` target the native button. Listen for its one bubbling `click` on the host. Enter and Space use native activation. No synthetic click or custom event.
- **Forms** — The internal type is always `button`. For submission use a native submit button or explicitly call `form.requestSubmit()` from the screen.
- **Tokens** — `--odp-size-sm`, `--odp-size-md`, `--odp-size-lg`, `--odp-primary`, `--odp-primary-soft`, `--odp-danger`, `--odp-focus`, `--odp-disabled`. Local overrides include `--odp-button-height`, `--odp-button-gap`, `--odp-button-padding`, `--odp-button-radius`, `--odp-button-background`, `--odp-button-color`, `--odp-button-shadow` and `--odp-button-tracking`.
