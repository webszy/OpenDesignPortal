import { paths, viewBoxes } from "./paths.js";

export class Icon extends HTMLElement {
  static observedAttributes = ["name", "size", "color", "stroke-width", "aria-label"];

  get name() { return this.getAttribute("name") || ""; }
  set name(value) { this.setAttribute("name", value); }
  get size() { return this.getAttribute("size"); }
  set size(value) { this.setAttribute("size", value); }

  connectedCallback() { this.#render(); }
  attributeChangedCallback() { if (this.isConnected) this.#render(); }

  #render() {
    const known = Object.hasOwn(paths, this.name);
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", Object.hasOwn(viewBoxes, this.name) ? viewBoxes[this.name] : "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.innerHTML = known ? paths[this.name] : paths.unknown;
    const size = Number(this.size);
    const stroke = Number(this.getAttribute("stroke-width"));
    if (Number.isFinite(size) && size > 0) svg.style.height = `${size}px`;
    if (Number.isFinite(stroke) && stroke > 0) svg.style.strokeWidth = stroke;
    svg.style.color = this.getAttribute("color") || "";
    this.toggleAttribute("data-unknown", !known);
    if (this.getAttribute("aria-label")?.trim()) {
      this.setAttribute("role", "img");
      this.removeAttribute("aria-hidden");
    } else {
      this.removeAttribute("role");
      this.setAttribute("aria-hidden", "true");
    }
    this.replaceChildren(svg);
  }
}
