// Rows may overlap when callers supply absolute positions. Prefix bottoms keep
// the binary search valid even when an earlier, unusually tall board spans rows.
export function indexRows(nodes) {
  const groups = new Map();
  for (const node of nodes) {
    const {y, height, labelHeight} = node.item;
    let row = groups.get(y);
    if (!row) groups.set(y, row = {y, bottom:y, nodes:[]});
    row.nodes.push(node);
    row.bottom = Math.max(row.bottom, y + height + labelHeight);
  }
  const rows = [...groups.values()].sort((a,b) => a.y - b.y);
  let bottom = -Infinity;
  for (const row of rows) row.prefixBottom = bottom = Math.max(bottom, row.bottom);
  return rows;
}

function lowerBound(rows, before) {
  let lo = 0, hi = rows.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (before(rows[mid])) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export function viewportRange(rows, {panX, panY, zoom}, width, height, labelHeight, overscan, direction) {
  const visible = new Set(), above = [], below = [];
  if (width <= 0 || height <= 0) return {visible, adjacent:[]};
  const top = -panY / zoom;
  const bottom = (height - panY + labelHeight) / zoom - labelHeight;
  const start = lowerBound(rows, row => row.prefixBottom <= top);
  const end = lowerBound(rows, row => row.y < bottom);
  const withinWidth = ({item}) => panX + (item.x+item.width)*zoom > 0 && panX + item.x*zoom < width;
  for (let i = start; i < end; i++) {
    for (const node of rows[i].nodes) {
      if (withinWidth(node) && node.item.y + node.item.height + labelHeight > top) visible.add(node);
    }
  }
  // A tall absolute board may overlap several entire rows. Preload the
  // nearest rows at the viewport edges, even while this board stays visible.
  const beforeTop = lowerBound(rows,row => row.y < top);
  let remaining = overscan;
  for (let i = beforeTop-1; i >= 0 && remaining > 0; i--) {
    if (rows[i].bottom > top) continue;
    above.push(...rows[i].nodes.filter(withinWidth));
    remaining--;
  }
  for (let i = end; i < Math.min(rows.length,end+overscan); i++) {
    below.push(...rows[i].nodes.filter(withinWidth));
  }
  return {visible, adjacent:direction < 0 ? above.concat(below) : below.concat(above)};
}

// The sticky layer is exactly one viewport high. Only the spacer scrolls.
// originY converts native scrollTop into a single viewport translation.
export function createScrollViewport(container, onScroll) {
  const port = document.createElement('div');
  port.className = 'html-canvas-scrollport';
  port.tabIndex = 0;
  port.style.cssText = 'position:absolute;inset:0;overflow:auto;overflow-x:hidden;overflow-anchor:none;overscroll-behavior:contain';
  const layer = document.createElement('div');
  layer.style.cssText = 'position:sticky;top:0;height:100%;overflow:clip';
  const spacer = document.createElement('div');
  spacer.setAttribute('aria-hidden','true');
  port.append(layer,spacer);
  container.append(port);
  let originY = 0, applied = 0, extra = -1;
  function read() {
    if (applied === port.scrollTop) return;
    applied = port.scrollTop;
    onScroll(originY-applied);
  }
  port.addEventListener('scroll',read,{passive:true});
  return {port, layer, read, sync(panY, topY, bottomY) {
    const origin = Math.max(topY,panY);
    const offset = origin-panY;
    // Dragging past either edge extends the native range so the opposite
    // end of the design stays reachable with the scrollbar alone.
    const height = Math.ceil(Math.max(offset,bottomY + origin - port.clientHeight));
    if (height !== extra) { spacer.style.height = `${height}px`; extra = height; }
    if (Math.abs(port.scrollTop-offset) >= 0.5) port.scrollTop = offset;
    applied = port.scrollTop;
    originY = panY + applied;
  }, destroy() { port.removeEventListener('scroll',read); port.remove(); }};
}
