import { HtmlCanvasElement } from "./html-canvas.js";

export {
  ARTBOARD_GAP,
  ARTBOARD_TITLE_HEIGHT,
  ARTBOARD_TITLE_GAP,
  ARTBOARD_LABEL_HEIGHT,
  ARTBOARD_DESCRIPTION_LIMIT,
  ARTBOARD_DESCRIPTION_GAP,
  ARTBOARD_DESCRIPTION_LINE,
  ARTBOARD_DESCRIPTION_LINES,
  ARTBOARD_DESCRIPTION_HEIGHT,
  ARTBOARD_DESCRIPTION_BLOCK,
  ARTBOARD_ROW_WIDTH,
  VIEW_PADDING,
  MIN_ZOOM,
  MAX_ZOOM,
  supportsHtmlInCanvas,
  isDrawableHref,
  clampZoom,
  layoutArtboards,
  artboardLayers,
  artboardTitleBox,
  artboardDescriptionBox,
  artboardDescription,
  artboardActionBox,
  fitView,
  resetView,
  zoomAt,
  createHtmlCanvas,
} from "./renderer.js";

export { HtmlCanvasElement };

if (typeof customElements !== "undefined" && !customElements.get("html-canvas")) {
  customElements.define("html-canvas", HtmlCanvasElement);
}
