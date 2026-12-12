# TabBar

`odp-tabbar` selects a navigation destination. From a top-level screen, load `../assets/components/v/1/styles.css` and `../assets/components/v/1/index.js` as a module. See `preview/components/v/1/tabbar.html`.

```html
<odp-tabbar id="nav" active="home" aria-label="Primary">
  <odp-tabbar-item value="home" icon="home">Home</odp-tabbar-item>
  <odp-tabbar-item value="search" icon="search">Search</odp-tabbar-item>
  <odp-tabbar-item value="profile" icon="user" disabled>Profile</odp-tabbar-item>
</odp-tabbar>
<script type="module">
  const nav = document.getElementById("nav");
  nav.addEventListener("odp-change", event => console.log(event.detail.value));
  nav.active = "search";
</script>
```

- **Attributes and properties** — `active` / `.active` is the selected value. `layout="inline"` places icons next to labels. The default stacks them vertically. Position the bar in the screen layout.
- **Content and variants** — Direct `odp-tabbar-item` children need unique, nonempty `value` / `.value` strings. Use text, `icon` plus text, or `icon` plus `aria-label` without text. Set `disabled` / `.disabled` to exclude an item.
- **States** — Select an enabled item. An invalid selection keeps the current item if available, otherwise the first enabled item. No available items leaves `.active` empty.
- **Methods and events** — Set `.active` or use an item's native `focus()` and `click()` behavior. The bar has no extra methods. A change after initialization emits one bubbling `odp-change` with `detail.value` and `detail.previous`. Handle navigation or content changes in the screen or prototype.
- **Accessibility** — Label the navigation landmark with `aria-label`. Native buttons use Tab, Shift+Tab, Enter and Space. The current destination has `aria-current="page"`. This component does not implement a tab panel widget.
- **Tokens** — `--odp-tab-height`, `--odp-tab-padding`, `--odp-tab-gap`, `--odp-tab-icon-gap`, `--odp-tab-font`, `--odp-tab-active`, `--odp-icon-size`, `--odp-muted`, `--odp-surface`, `--odp-line`.
