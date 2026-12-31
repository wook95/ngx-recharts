export interface TreemapNode {
  /** Row of the data */
  row: any;
  name: string;
  /** Own value, or the sum of the children */
  value: number;
  depth: number;
  /** Place among the siblings */
  index: number;
  x: number;
  y: number;
  width: number;
  height: number;
  children: TreemapNode[];
}

interface Rect { x: number; y: number; width: number; height: number }

export interface TreemapOptions {
  dataKey: string;
  nameKey: string;
  aspectRatio: number;
}

/** Root over the rows, every node with its place. Port of computeNode and squarify in recharts/src/chart/Treemap.tsx. */
export function layoutTreemap(root: any, { width, height }: { width: number; height: number }, options: TreemapOptions): TreemapNode {
  const node = nodeOf(root, 0, 0, options);
  Object.assign(node, { width, height });
  squarify(node, options.aspectRatio);
  return node;
}

function nodeOf(row: any, depth: number, index: number, options: TreemapOptions): TreemapNode {
  const children: TreemapNode[] = (row.children ?? []).map((child: any, i: number) => nodeOf(child, depth + 1, i, options));
  const own = Number(row[options.dataKey]);
  return {
    row, depth, index, children,
    name: String(row[options.nameKey] ?? ''),
    value: children.length ? children.reduce((sum, { value }) => sum + value, 0) : own > 0 ? own : 0,
    x: 0, y: 0, width: 0, height: 0,
  };
}

/** Fills a node with its children, row by row along the shorter side, as close to the aspect ratio as possible */
function squarify(node: TreemapNode, aspectRatio: number): void {
  let rest: Rect = { x: node.x, y: node.y, width: node.width, height: node.height };
  const scale = node.value > 0 ? (node.width * node.height) / node.value : 0;
  const areaOf = (child: TreemapNode) => child.value * scale;
  let row: TreemapNode[] = [];
  let best = Infinity;

  for (let i = 0; i < node.children.length;) {
    const child = node.children[i];
    const score = worstScore([...row, child].map(areaOf), Math.min(rest.width, rest.height), aspectRatio);
    if (score <= best) {
      row.push(child);
      best = score;
      i++;
    } else {
      rest = placeRow(row, areaOf, rest, false);
      row = [];
      best = Infinity;
    }
  }
  if (row.length) placeRow(row, areaOf, rest, true);
  node.children.forEach(child => squarify(child, aspectRatio));
}

function worstScore(areas: number[], side: number, aspectRatio: number): number {
  const total = areas.reduce((sum, area) => sum + area, 0) ** 2;
  const square = side * side;
  return total
    ? Math.max((square * Math.max(...areas) * aspectRatio) / total, total / (square * Math.min(...areas) * aspectRatio))
    : Infinity;
}

/** Places nodes next to each other along the shorter side in whole pixels and returns what is left. The last row takes all of it. */
function placeRow(row: TreemapNode[], areaOf: (node: TreemapNode) => number, rect: Rect, isLast: boolean): Rect {
  const isAcross = rect.width <= rect.height;
  const [length, depth] = isAcross ? [rect.width, rect.height] : [rect.height, rect.width];
  const area = row.reduce((sum, node) => sum + areaOf(node), 0);
  const thickness = isLast ? depth : Math.min(length ? Math.round(area / length) : 0, depth);

  let used = 0;
  row.forEach((node, i) => {
    const wanted = Math.min(thickness ? Math.round(areaOf(node) / thickness) : 0, length - used);
    const size = i === row.length - 1 ? length - used : wanted;
    Object.assign(node, isAcross
      ? { x: rect.x + used, y: rect.y, width: size, height: thickness }
      : { x: rect.x, y: rect.y + used, width: thickness, height: size });
    used += size;
  });
  return isAcross
    ? { ...rect, y: rect.y + thickness, height: rect.height - thickness }
    : { ...rect, x: rect.x + thickness, width: rect.width - thickness };
}
