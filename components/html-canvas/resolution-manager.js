const DEFAULT_LEVELS = [0.25, 0.5, 1, 2];

export function resolutionLevels(levels = DEFAULT_LEVELS, maximum = 2) {
  const cap = Number.isFinite(maximum) && maximum > 0 ? maximum : 2;
  const values = Array.isArray(levels) ? levels.filter(n => Number.isFinite(n) && n > 0) : [];
  return [...new Set((values.length ? values : DEFAULT_LEVELS).map(n => Math.min(n, cap)))].sort((a, b) => a - b);
}

export function rasterSize(board, scale) {
  const width = Math.max(1, Math.round(board.width * scale));
  const height = Math.max(1, Math.round(board.height * scale));
  return { scale, width, height, bytes: width * height * 4 };
}

export function preferredScale(levels, demand, previous) {
  const index = levels.findIndex(level => level >= demand);
  if (index < 0) return levels.at(-1);
  // A board upgraded just above a boundary stays sharp until zoom drops 10% below it.
  if (previous != null && previous === levels[index + 1] && demand > levels[index] * 0.9) return previous;
  return levels[index];
}

// Guarantee a first image for every visible board before spending on quality.
// Leave working space for a staging canvas and an incoming replacement bitmap.
export function planVisible(visible, focused, levels, demand, budget, entryFor) {
  const ordered = [...visible];
  const focusIndex = ordered.findIndex(node => node.board.id === focused);
  if (focusIndex > 0) ordered.unshift(...ordered.splice(focusIndex, 1));
  const targets = new Map();
  let total = 0, largest = 0;
  function assignFloor(scale) {
    total = largest = 0;
    for (const node of ordered) {
      const size = rasterSize(node.board, scale);
      targets.set(node, size);
      total += size.bytes;
      largest = Math.max(largest, size.bytes);
    }
  }
  let floor = levels[0];
  assignFloor(floor);
  while (total + 2 * largest > budget && largest > 4) {
    floor /= 2;
    assignFloor(floor);
  }
  if (total + 2 * largest > budget) return new Map();
  function improve(node, level) {
    const size = rasterSize(node.board, level);
    const next = total + size.bytes - targets.get(node).bytes;
    if (next + 2 * Math.max(largest, size.bytes) > budget) return;
    total = next;
    largest = Math.max(largest, size.bytes);
    targets.set(node, size);
  }
  const goals = new Map(ordered.map(node => [node, preferredScale(levels, demand, entryFor(node)?.resolutionScale)]));
  const first = ordered[0];
  if (first && first.board.id === focused) {
    for (const level of levels) if (level <= goals.get(first)) improve(first, level);
  }
  for (const level of levels) {
    for (const node of ordered) {
      if (level > targets.get(node).scale && level <= goals.get(node)) improve(node, level);
    }
  }
  return targets;
}
