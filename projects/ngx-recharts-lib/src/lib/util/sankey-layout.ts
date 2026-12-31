export interface SankeyData {
  nodes: any[];
  /** Source and target are places in nodes */
  links: { source: number; target: number; value: number; [key: string]: any }[];
}

export interface SankeyNode {
  row: any;
  index: number;
  value: number;
  /** Column, counted from the left */
  depth: number;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Links that come in and go out, from top to bottom */
  incoming: SankeyLink[];
  outgoing: SankeyLink[];
}

export interface SankeyLink {
  row: any;
  index: number;
  source: SankeyNode;
  target: SankeyNode;
  value: number;
  /** Thickness, and the distances of the upper edge from the top of both nodes */
  size: number;
  sourceY: number;
  targetY: number;
}

export interface SankeyOptions {
  width: number;
  height: number;
  nodeWidth: number;
  nodePadding: number;
  iterations: number;
  sort: boolean;
}

/** Places nodes in columns and moves them up and down until the links run as straight as possible. Port of computeData in recharts/src/chart/Sankey.tsx. */
export function layoutSankey(data: SankeyData, options: SankeyOptions): { nodes: SankeyNode[]; links: SankeyLink[] } {
  const { width, height, nodeWidth, nodePadding, iterations, sort } = options;
  const nodes = data.nodes.map((row, index): SankeyNode =>
    ({ row, index, value: 0, depth: 0, x: 0, y: 0, width: 0, height: 0, incoming: [], outgoing: [] }));
  const links = data.links.flatMap((row, index): SankeyLink[] => {
    const [source, target] = [nodes[row.source], nodes[row.target]];
    return source && target ? [{ row, index, source, target, value: row.value || 0, size: 0, sourceY: 0, targetY: 0 }] : [];
  });
  for (const link of links) {
    link.source.outgoing.push(link);
    link.target.incoming.push(link);
  }
  for (const node of nodes) node.value = Math.max(sumOf(node.incoming), sumOf(node.outgoing));

  const setDepth = (node: SankeyNode) => {
    for (const { target } of node.outgoing) {
      target.depth = Math.max(node.depth + 1, target.depth);
      setDepth(target);
    }
  };
  nodes.filter(({ incoming }) => !incoming.length).forEach(setDepth);
  const lastDepth = Math.max(0, ...nodes.map(({ depth }) => depth));
  if (lastDepth >= 1) {
    for (const node of nodes) {
      if (!node.outgoing.length) node.depth = lastDepth;
      node.x = (node.depth * (width - nodeWidth)) / lastDepth;
      node.width = nodeWidth;
    }
  }

  const columns: SankeyNode[][] = [];
  for (const node of nodes) (columns[node.depth] ??= []).push(node);
  const filled = columns.filter(Boolean);
  const scale = Math.min(...filled.map(column => (height - (column.length - 1) * nodePadding) / sumOf(column)));
  for (const column of filled) column.forEach((node, i) => Object.assign(node, { y: i, height: node.value * scale }));
  for (const link of links) link.size = link.value * scale;

  const separate = () => filled.forEach(column => separateNodes(column, height, nodePadding, sort));
  separate();
  let alpha = 1;
  for (let i = 0; i < iterations; i++) {
    alpha *= 0.99;
    for (const column of [...filled].reverse()) column.forEach(node => moveTowards(node, node.outgoing, 'target', alpha));
    separate();
    for (const column of filled) column.forEach(node => moveTowards(node, node.incoming, 'source', alpha));
    separate();
  }

  for (const node of nodes) {
    node.outgoing.sort((a, b) => a.target.y - b.target.y);
    node.incoming.sort((a, b) => a.source.y - b.source.y);
    node.outgoing.reduce((y, link) => ((link.sourceY = y), y + link.size), 0);
    node.incoming.reduce((y, link) => ((link.targetY = y), y + link.size), 0);
  }
  return { nodes, links };
}

const sumOf = (items: { value: number }[]) => items.reduce((sum, { value }) => sum + value, 0);
const centerOf = (node: SankeyNode) => node.y + node.height / 2;

/** Moves a node to the average height of its neighbours, heavier links count more */
function moveTowards(node: SankeyNode, links: SankeyLink[], end: 'source' | 'target', alpha: number): void {
  const total = sumOf(links);
  if (!total) return;
  const wanted = links.reduce((sum, link) => sum + centerOf(link[end]) * link.value, 0) / total;
  node.y += (wanted - centerOf(node)) * alpha;
}

/** Pushes overlapping nodes of a column down, and up again where they left the chart */
function separateNodes(column: SankeyNode[], height: number, padding: number, sort: boolean): void {
  if (sort) column.sort((a, b) => a.y - b.y);
  let edge = 0;
  for (const node of column) {
    node.y = Math.max(node.y, edge);
    edge = node.y + node.height + padding;
  }
  edge = height + padding;
  for (const node of [...column].reverse()) {
    const over = node.y + node.height + padding - edge;
    if (over <= 0) break;
    node.y -= over;
    edge = node.y;
  }
}
