import { Button } from "../button/index.js";

export class TabBarItem extends Button {
  get value() { return this.getAttribute("value") || ""; }
  set value(value) { this.setAttribute("value", value); }
}

export class TabBar extends HTMLElement {
  static observedAttributes = ["active"];
  #current;
  #observer = new MutationObserver(() => this.#sync());
  #select = event => {
    const item = event.target.closest("odp-tabbar-item");
    if (item?.parentElement === this && !item.disabled && !item.loading) this.active = item.value;
  };

  get active() { return this.getAttribute("active") || ""; }
  set active(value) { this.setAttribute("active", value); }

  connectedCallback() {
    this.setAttribute("role", "navigation");
    this.#current = undefined;
    this.#sync();
    this.addEventListener("click", this.#select);
    this.#observer.observe(this, {
      childList: true, subtree: true, attributes: true, attributeFilter: ["value", "disabled", "loading"],
    });
  }

  disconnectedCallback() {
    this.removeEventListener("click", this.#select);
    this.#observer.disconnect();
  }

  attributeChangedCallback() { if (this.isConnected) this.#sync(); }

  #sync() {
    const items = [...this.querySelectorAll(":scope > odp-tabbar-item")];
    if (items.some(item => !(item instanceof TabBarItem)) || (!items.length && this.#current === undefined)) return;
    const enabled = items.filter(item => item.value && !item.disabled && !item.loading && !item.querySelector(":scope > button:disabled"));
    const selected = enabled.find(item => item.value === this.active)
      || enabled.find(item => item.value === this.#current) || enabled[0];
    const value = selected?.value || "";
    const previous = this.#current;
    this.#current = value;
    for (const item of items) {
      const button = item.querySelector(":scope > button");
      if (!button) continue;
      if (item === selected) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    }
    if (this.active !== value) this.active = value;
    if (previous !== undefined && previous !== value) {
      this.dispatchEvent(new CustomEvent("odp-change", { bubbles: true, detail: { value, previous } }));
    }
  }
}
