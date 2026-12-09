// Component preview sizing for the design portal. Padding stays on the card, not in the iframe.

export const COMPONENT_PREVIEW_WIDTH = 390;

const SKIPPED_TAGS = new Set(["SCRIPT", "STYLE", "LINK", "META", "TITLE", "TEMPLATE", "NOSCRIPT"]);

function roundSize(value) {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0 || number > 4000) return 0;
  return Math.round(number);
}

// Manifest width and height win. Otherwise the iframe uses the default width and waits to be measured.
export function previewFrameSize(item) {
  const width = roundSize(item?.width);
  const height = roundSize(item?.height);
  const configured = item?.configuredSize === true && width > 0 && height > 0;
  return {
    configured,
    width: configured ? width : COMPONENT_PREVIEW_WIDTH,
    height: configured ? height : 0,
  };
}

function pushLength(values, value) {
  const text = String(value || "").trim();
  if (text) values.push(text);
}

function collectRules(rules, element, values, view) {
  if (!rules) return;
  for (const rule of rules) {
    if (rule.type === 1) {
      const height = rule.style?.getPropertyValue("height") || "";
      const minHeight = rule.style?.getPropertyValue("min-height") || "";
      if (!height && !minHeight) continue;
      let matched = false;
      try { matched = element.matches(rule.selectorText); }
      catch { matched = false; }
      if (!matched) continue;
      pushLength(values, height);
      pushLength(values, minHeight);
    } else if (rule.type === 4) {
      let active = false;
      try { active = view.matchMedia(rule.conditionText || rule.media.mediaText).matches; }
      catch { active = false; }
      if (active) collectRules(rule.cssRules, element, values, view);
    } else if (rule.cssRules) {
      collectRules(rule.cssRules, element, values, view);
    }
  }
}

function declaredHeightValues(element) {
  const values = [];
  pushLength(values, element.style?.getPropertyValue("height"));
  pushLength(values, element.style?.getPropertyValue("min-height"));
  const doc = element.ownerDocument;
  const view = doc?.defaultView;
  if (!view) return values;
  let sheets;
  try { sheets = doc.styleSheets; }
  catch { return values; }
  for (const sheet of sheets) {
    let rules;
    try { rules = sheet.cssRules; }
    catch { continue; }
    collectRules(rules, element, values, view);
  }
  return values;
}

function hasViewportUnit(values) {
  return values.some((value) => /(?:vh|dvh|svh|lvh)\b/i.test(value));
}

function hasPercent(values) {
  return values.some((value) => value.includes("%"));
}

function coversViewport(element, doc) {
  const view = doc.defaultView;
  const height = doc.documentElement?.clientHeight || view?.innerHeight || 0;
  const width = doc.documentElement?.clientWidth || view?.innerWidth || 0;
  if (height < 8 || width < 8) return false;
  const box = element.getBoundingClientRect();
  return box.height >= height - 1 && box.width >= width * 0.85;
}

// A viewport shell is the stretched page around a component, not the component itself.
function isViewportShell(element, doc) {
  const values = declaredHeightValues(element);
  const viewportUnit = hasViewportUnit(values);
  const percent = hasPercent(values);
  if (element === doc.documentElement || element === doc.body) return viewportUnit || percent;
  const position = doc.defaultView?.getComputedStyle(element).position;
  const outOfFlow = position === "fixed" || position === "absolute" || position === "sticky";
  if (outOfFlow) return (viewportUnit || percent) && coversViewport(element, doc);
  return viewportUnit && coversViewport(element, doc);
}

function markedRoots(doc) {
  const meta = doc.querySelector("meta[name='opendesignportal-component' i]");
  const selector = meta?.getAttribute("content")?.trim();
  if (selector) {
    try {
      const found = [...doc.querySelectorAll(selector)];
      if (found.length) return found;
    } catch {
      // The marker is not a selector. Attribute markers remain available.
    }
  }
  return [...doc.querySelectorAll("[data-opendesignportal-component], [data-component-root]")];
}

function hasBox(element) {
  const box = element.getBoundingClientRect();
  return box.width > 0.5 || box.height > 0.5;
}

function collectContent(element, doc, found) {
  for (const child of element.children) {
    if (SKIPPED_TAGS.has(child.tagName)) continue;
    if (isViewportShell(child, doc) || !hasBox(child)) {
      collectContent(child, doc, found);
      continue;
    }
    found.push(child);
  }
}

function cluster(elements) {
  let top = Infinity;
  let left = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  const boxes = [];
  for (const element of elements) {
    if (!element?.getBoundingClientRect) continue;
    const box = element.getBoundingClientRect();
    if (box.width <= 0.5 && box.height <= 0.5) continue;
    boxes.push(element);
    top = Math.min(top, box.top);
    left = Math.min(left, box.left);
    right = Math.max(right, box.right);
    bottom = Math.max(bottom, box.bottom);
  }
  if (!boxes.length) return null;
  return {
    width: Math.max(0, right - left),
    height: Math.max(0, bottom - top),
    elements: boxes,
  };
}

// Measure the component border box. Viewport height and document scroll height are not the result.
export function measureComponent(doc) {
  if (!doc?.body) return null;
  const marked = cluster(markedRoots(doc));
  if (marked) return marked;
  const found = [];
  collectContent(doc.body, doc, found);
  const content = cluster(found);
  if (content) return content;
  if (!isViewportShell(doc.body, doc)) return cluster([doc.body]);
  return null;
}
