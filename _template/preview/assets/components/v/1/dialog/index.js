let nextId = 0;

export class Dialog extends HTMLElement {
  static observedAttributes = ["aria-label", "aria-labelledby", "aria-describedby", "close-label"];

  #id = `odp-dialog-${++nextId}`;
  #dialog = document.createElement("dialog");
  #close = document.createElement("button");
  #observer = new MutationObserver(() => this.#update());
  #opener;

  constructor() {
    super();
    this.#close.type = "button";
    this.#close.className = "odp-close";
    this.#close.innerHTML = '<odp-icon name="close" size="20"></odp-icon>';
    this.#dialog.addEventListener("click", event => {
      const action = event.target.closest("[data-close]");
      if (action || this.#close.contains(event.target)) {
        this.close(action?.getAttribute("data-close"));
      } else if (event.target === this.#dialog && this.backdropClose) {
        const box = this.#dialog.getBoundingClientRect();
        if (event.clientX < box.left || event.clientX >= box.right ||
            event.clientY < box.top || event.clientY >= box.bottom) this.close();
      }
    });
    this.#dialog.addEventListener("close", () => this.#finish());
  }

  get backdropClose() { return this.hasAttribute("backdrop-close"); }
  set backdropClose(value) { this.toggleAttribute("backdrop-close", value); }
  get isOpen() { return this.#dialog.open; }

  connectedCallback() {
    this.#update();
    this.#observer.observe(this, { childList: true, subtree: true });
  }

  disconnectedCallback() {
    this.#observer.disconnect();
    this.close();
  }

  attributeChangedCallback() { if (this.isConnected) this.#update(); }

  #update() {
    const dialog = this.#dialog;
    if (dialog.parentNode !== this) {
      dialog.replaceChildren(...this.childNodes, this.#close);
      this.append(dialog);
    } else {
      for (const node of [...this.childNodes]) {
        if (node !== dialog) dialog.insertBefore(node, this.#close);
      }
    }
    this.#close.setAttribute("aria-label", this.getAttribute("close-label") || "Close");
    const title = dialog.querySelector("h1, h2, h3, h4, h5, h6");
    const description = dialog.querySelector("[data-description]") || dialog.querySelector("p");
    if (title) title.id ||= `${this.#id}-title`;
    if (description) description.id ||= `${this.#id}-description`;
    const label = this.getAttribute("aria-label");
    const attributes = {
      "aria-label": label,
      "aria-labelledby": this.getAttribute("aria-labelledby") || (!label && title?.id),
      "aria-describedby": this.getAttribute("aria-describedby") || description?.id,
    };
    for (const [name, value] of Object.entries(attributes)) {
      if (value) dialog.setAttribute(name, value);
      else dialog.removeAttribute(name);
    }
  }

  open() {
    if (!this.isConnected || this.isOpen) return;
    this.#update();
    this.#opener = document.activeElement;
    this.#dialog.returnValue = "";
    this.#dialog.showModal();
    this.dispatchEvent(new CustomEvent("odp-open", { bubbles: true }));
  }

  close(value = "") {
    if (!this.isOpen) return;
    this.#dialog.close(value);
    this.#finish();
  }

  #finish() {
    if (this.isOpen || !this.#opener) return;
    const opener = this.#opener;
    this.#opener = null;
    if (opener.isConnected && document.activeElement === document.body) opener.focus({ preventScroll: true });
    this.dispatchEvent(new CustomEvent("odp-close", {
      bubbles: true, detail: { value: this.#dialog.returnValue },
    }));
  }
}
