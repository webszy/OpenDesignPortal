# Dialog

`odp-dialog` presents a notice, prompt or confirmation using a native modal dialog. From a top-level screen, load `../assets/components/v/1/styles.css` and `../assets/components/v/1/index.js` as a module. See `preview/components/v/1/dialog.html`.

```html
<odp-button id="show">Review</odp-button>
<odp-dialog id="review" backdrop-close>
  <h2>Discard changes?</h2>
  <p>You will lose your unsaved edits.</p>
  <footer>
    <odp-button variant="secondary" data-close="cancel">Cancel</odp-button>
    <odp-button variant="danger" data-close="discard">Discard</odp-button>
  </footer>
</odp-dialog>
<script type="module">
  const dialog = document.getElementById("review");
  document.getElementById("show").addEventListener("click", () => dialog.open());
  dialog.addEventListener("odp-close", event => console.log(event.detail.value));
</script>
```

- **Content and accessibility** — Provide a visible heading, body and optional `footer`. The first heading names the dialog. `[data-description]` or the first paragraph describes it. Override with `aria-labelledby`, `aria-label` or `aria-describedby`. Use `close-label` to localize the close control. Use `autofocus` on a native control to set initial focus.
- **Attributes and properties** — Boolean `backdrop-close` / `.backdropClose` allows dismissal outside the panel, off by default. `.isOpen` is read-only.
- **Methods and states** — `open()` enters the modal state after mounting. `close(value = "")` dismisses it. Repeated calls in the same state do nothing. The browser manages the modal backdrop, focus containment, Escape and focus return. Keep the opener mounted. No page scroll styles are changed.
- **Events** — `odp-open` and `odp-close` bubble. The latter provides `detail.value`, taken from the clicked action's `data-close` or `close(value)`. Escape, backdrop and the built-in close control return an empty string. Handle business decisions in the screen.
- **Tokens** — `--odp-dialog-width`, `--odp-dialog-padding`, `--odp-surface`, `--odp-radius`, `--odp-line`, `--odp-shadow`, `--odp-backdrop`, `--odp-title`, `--odp-body`.
