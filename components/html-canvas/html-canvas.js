import { createHtmlCanvas, supportsHtmlInCanvas } from "./renderer.js";

// Light DOM on purpose. Drawn nodes have to be direct children of the canvas
// element. Shadow DOM was not used because that tree is not the canvas subtree
// the native API documents.

export class HtmlCanvasElement extends HTMLElement {
  #controller = null;
  #artboards = [];
  #actions = [];
  #selectedId = "";
  #zoom = null;
  #pendingFit = null;
  #pendingReset = false;
  #failed = false;

  connectedCallback() {
    this.#ensure();
  }

  disconnectedCallback() {
    this.#controller?.destroy();
    this.#controller = null;
  }

  #number(name) {
    return this.hasAttribute(name) ? Number(this.getAttribute(name)) : undefined;
  }

  #ensure() {
    if (!this.isConnected || this.#controller || this.#failed) return;
    if (!supportsHtmlInCanvas()) {
      this.#failed = true;
      this.dispatchEvent(new CustomEvent("unsupported"));
      return;
    }
    this.#controller = createHtmlCanvas(this, this.#artboards, {
      mode: this.getAttribute("render-mode"),
      columns: this.#number('columns'),
      rowGap: this.#number('row-gap'),
      columnGap: this.#number('column-gap'),
      overscanRows: this.#number('overscan-rows'),
      maxLiveIframes: this.#number('max-live-iframes'),
      cacheBytes: this.hasAttribute("cache-bytes") ? Number(this.getAttribute("cache-bytes")) : undefined,
      concurrency: this.hasAttribute("capture-concurrency") ? Number(this.getAttribute("capture-concurrency")) : undefined,
      adaptiveResolution: this.getAttribute("adaptive-resolution") !== "false",
      resolutionLevels: this.getAttribute("resolution-levels")?.split(",").map(Number),
      maxResolutionScale: this.hasAttribute("max-resolution-scale") ? Number(this.getAttribute("max-resolution-scale")) : undefined,
      resolutionUpgradeDelay: this.hasAttribute("resolution-upgrade-delay") ? Number(this.getAttribute("resolution-upgrade-delay")) : undefined,
      selectedId: this.#selectedId,
      actions: this.#actions,
      ariaLabel: this.getAttribute("aria-label") || "Artboards",
      onViewChange: (view) => {
        this.dispatchEvent(new CustomEvent("view", { detail: view }));
      },
      onStatus: (artboard) => {
        this.dispatchEvent(new CustomEvent("status", { detail: artboard }));
      },
      onLoadingStart: (detail) => {
        this.dispatchEvent(new CustomEvent("loadingstart", { detail }));
      },
      onLoadingProgress: (detail) => {
        this.dispatchEvent(new CustomEvent("loadingprogress", { detail }));
      },
      onReady: (detail) => {
        this.dispatchEvent(new CustomEvent("ready", { detail }));
      },
      onError: (detail) => {
        this.dispatchEvent(new CustomEvent("error", { detail }));
      },
    });
    if (!this.#controller) {
      this.#failed = true;
      this.dispatchEvent(new CustomEvent("unsupported"));
      return;
    }
    if (this.#selectedId) this.#controller.select(this.#selectedId);
    if (this.#zoom != null) this.#controller.setZoom(this.#zoom);
    else if (this.#pendingReset) this.#controller.resetView();
    else if (this.#pendingFit) this.#controller[this.#pendingFit]();
    this.#zoom = null;
    this.#pendingFit = false;
    this.#pendingReset = false;
  }

  setArtboards(artboards) {
    this.#artboards = Array.isArray(artboards) ? artboards.map((board) => ({ ...board })) : [];
    if (this.#controller) this.#controller.setArtboards(this.#artboards);
    else this.#ensure();
  }

  getArtboards() {
    if (this.#controller) return this.#controller.getArtboards();
    return this.#artboards.map((board) => ({ ...board }));
  }

  refreshArtboard(id) {
    this.#controller?.refreshArtboard(id);
  }

  getStats() {
    return this.#controller?.getStats() ?? null;
  }

  setLayout(changes = {}) {
    for (const [key,attr] of Object.entries({columns:'columns',rowGap:'row-gap',columnGap:'column-gap',overscanRows:'overscan-rows'})) {
      if (Number.isFinite(changes[key])) this.setAttribute(attr,String(changes[key]));
    }
    this.#controller?.setLayout(changes);
  }

  setActions(actions) {
    this.#actions = Array.isArray(actions) ? actions.filter((action) => action && typeof action.create === "function") : [];
    this.#controller?.setActions(this.#actions);
  }

  fitAll() {
    if (this.#controller) this.#controller.fitAll();
    else {
      this.#pendingFit = "fitAll";
      this.#pendingReset = false;
      this.#zoom = null;
    }
  }

  fitWidth() {
    if (this.#controller) this.#controller.fitWidth();
    else {
      this.#pendingFit = 'fitWidth';
      this.#pendingReset = false;
      this.#zoom = null;
    }
  }

  centerActualSize() {
    if (this.#controller) this.#controller.centerActualSize();
    else {
      this.#pendingFit = "centerActualSize";
      this.#pendingReset = false;
      this.#zoom = null;
    }
  }

  setZoom(zoom) {
    const next = Number(zoom);
    if (this.#controller) this.#controller.setZoom(next);
    else {
      this.#zoom = next;
      this.#pendingFit = false;
      this.#pendingReset = false;
    }
  }

  getZoom() {
    return this.#controller ? this.#controller.getZoom() : (this.#zoom ?? 1);
  }

  resetView() {
    if (this.#controller) this.#controller.resetView();
    else {
      this.#pendingReset = true;
      this.#pendingFit = false;
      this.#zoom = null;
    }
  }

  select(id) {
    this.#selectedId = String(id || "");
    this.#controller?.select(this.#selectedId);
  }

  setGeometrySuspended(suspended) {
    this.#controller?.setGeometrySuspended(suspended);
  }

  destroy() {
    this.#controller?.destroy();
    this.#controller = null;
    this.#failed = false;
    this.#artboards = [];
    this.#pendingFit = false;
    this.#pendingReset = false;
    this.#zoom = null;
  }
}
