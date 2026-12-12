export class Button extends HTMLElement {
  static observedAttributes = ["disabled", "loading", "aria-label", "icon"];

  #control = document.createElement("button");
  #icon = document.createElement("odp-icon");
  #observer = new MutationObserver(() => this.#update());
  #guard = event => {
    if (this.#control.disabled) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  };

  get disabled() { return this.hasAttribute("disabled"); }
  set disabled(value) { this.toggleAttribute("disabled", value); }
  get loading() { return this.hasAttribute("loading"); }
  set loading(value) { this.toggleAttribute("loading", value); }
  get variant() { return this.getAttribute("variant") || "primary"; }
  set variant(value) { this.setAttribute("variant", value); }
  get size() { return this.getAttribute("size") || "md"; }
  set size(value) { this.setAttribute("size", value); }

  focus(options) { this.#control.focus(options); }
  click() { this.#control.click(); }

  connectedCallback() {
    this.#control.type = "button";
    this.#update();
    this.addEventListener("click", this.#guard, true);
    this.#observer.observe(this, { childList: true, subtree: true, characterData: true });
  }

  disconnectedCallback() {
    this.removeEventListener("click", this.#guard, true);
    this.#observer.disconnect();
  }

  attributeChangedCallback() { if (this.isConnected) this.#update(); }

  #update() {
    const button = this.#control;
    if (button.parentNode !== this) {
      button.replaceChildren(...this.childNodes);
      this.append(button);
    } else {
      for (const node of [...this.childNodes]) {
        if (node !== button) button.append(node);
      }
    }
    const icon = this.getAttribute("icon");
    if (icon) {
      if (this.#icon.name !== icon) this.#icon.name = icon;
      if (button.firstChild !== this.#icon) button.prepend(this.#icon);
    } else {
      this.#icon.remove();
    }
    const iconOnly = !button.textContent.trim();
    const label = this.getAttribute("aria-label")?.trim()
      || (iconOnly && button.querySelector("odp-icon")?.getAttribute("aria-label")?.trim());
    if (label) button.setAttribute("aria-label", label);
    else button.removeAttribute("aria-label");
    button.classList.toggle("is-icon", iconOnly);
    const unnamed = iconOnly && !label;
    if (unnamed) button.setAttribute("aria-hidden", "true");
    else button.removeAttribute("aria-hidden");
    button.disabled = this.disabled || this.loading || unnamed;
    button.setAttribute("aria-busy", String(this.loading));
  }
}
