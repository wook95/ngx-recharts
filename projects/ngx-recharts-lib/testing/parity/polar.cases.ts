/** Cases of the charts without x and y axes. Drawn with recharts 3.3.0 by tools/parity/capture.mjs and with this library in polar.parity.spec.ts. */
export interface PolarPart {
  is: 'Pie' | 'Radar' | 'RadialBar' | 'Funnel' | 'PolarAngleAxis' | 'PolarRadiusAxis' | 'PolarGrid' | 'Tooltip' | 'Legend';
  /** Colors of the Cell children */
  cells?: (string | Record<string, any>)[];
  labelLists?: Record<string, any>[];
  [input: string]: any;
}

export interface PolarParityCase {
  chart: 'pie' | 'radar' | 'radial-bar' | 'funnel' | 'treemap' | 'sankey' | 'sunburst';
  width: number;
  height: number;
  data?: any;
  /** Inputs of the chart */
  inputs?: Record<string, any>;
  parts: PolarPart[];
  /** Places of the mouse as fractions of the plot area */
  hover: [number, number][];
}

const data = [{ name: 'A', v: 400, w: 24 }, { name: 'B', v: 300, w: 13 }, { name: 'C', v: 200, w: 98 }, { name: 'D', v: 100, w: 39 }];
const TOOLTIP: PolarPart = { is: 'Tooltip' };
const pie = (inputs: Record<string, any> = {}): PolarPart => ({ is: 'Pie', data, dataKey: 'v', ...inputs });
const pies = (...parts: PolarPart[]): PolarParityCase => ({ chart: 'pie', width: 400, height: 300, parts, hover: [] });

const subjects = [{ s: 'Math', a: 120, b: 110 }, { s: 'Chinese', a: 98, b: 130 }, { s: 'English', a: 86, b: 130 }, { s: 'Geography', a: 99, b: 100 }, { s: 'Physics', a: 85, b: 90 }, { s: 'History', a: 65, b: 85 }];
const radar = (inputs: Record<string, any> = {}): PolarPart => ({ is: 'Radar', dataKey: 'a', stroke: '#8884d8', fill: '#8884d8', fillOpacity: 0.6, ...inputs });
const grid = (inputs: Record<string, any> = {}): PolarPart => ({ is: 'PolarGrid', ...inputs });
const angles = (inputs: Record<string, any> = {}): PolarPart => ({ is: 'PolarAngleAxis', dataKey: 's', ...inputs });
const radii = (inputs: Record<string, any> = {}): PolarPart => ({ is: 'PolarRadiusAxis', ...inputs });
const radars = (...parts: PolarPart[]): PolarParityCase => ({ chart: 'radar', width: 400, height: 300, data: subjects, parts, hover: [] });

const RADAR_CASES: Record<string, PolarParityCase> = {
  radarOpaque: radars(angles(), { is: 'Radar', dataKey: 'a', fill: 'gold', stroke: 'red' }),
  radarSameNames: { ...radars(grid(), angles(), radii(), radar()), data: subjects.map((row, i) => (i === 3 ? { ...row, s: 'Math' } : row)) },
  radarNumberAngles: { ...radars(grid(), angles({ dataKey: 'at', type: 'number' }), radar()), data: [0, 10, 30, 60, 100, 180].map((at, i) => ({ at, a: 50 + i * 10 })) },
  radarAllNull: { ...radars(grid(), angles(), radii(), radar()), data: subjects.map(({ s }) => ({ s, a: null })) },
  radarNoData: { ...radars(grid(), angles(), radii(), radar()), data: [] },
  radar: radars(radar()),
  radarAll: radars(grid(), angles(), radii(), radar()),
  radarTwo: radars(grid(), angles(), radii({ angle: 30, domain: [0, 150] }), radar(), radar({ dataKey: 'b', stroke: '#82ca9d', fill: '#82ca9d' })),
  radarDots: radars(angles(), radar({ dot: true })),
  radarDotStyled: radars(angles(), radar({ dot: { r: 6, fill: 'red' } })),
  radarHidden: radars(grid(), angles(), radii(), radar({ hide: true }), radar({ dataKey: 'b' })),
  radarSized: { ...radars(grid(), angles(), radii(), radar()), inputs: { cx: '40%', cy: 160, innerRadius: 20, outerRadius: '60%' } },
  radarTurned: { ...radars(grid(), angles(), radii(), radar({ dot: true })), inputs: { startAngle: 0, endAngle: 360 } },
  radarHalf: { ...radars(grid(), angles(), radii(), radar({ dot: true })), inputs: { startAngle: 180, endAngle: 0 } },
  radarMargin: { ...radars(grid(), angles(), radii(), radar()), inputs: { margin: { top: 40, right: 10, bottom: 0, left: 60 } } },
  radarRange: { ...radars(angles(), radii(), radar({ dataKey: 'r' })), data: subjects.map(({ s, a }) => ({ s, r: [a - 40, a] })) },
  radarNull: { ...radars(angles(), radii(), radar({ dot: true })), data: subjects.map((row, i) => (i === 2 ? { ...row, a: null } : row)) },
  radarNullConnected: { ...radars(angles(), radii(), radar({ connectNulls: true, dot: true })), data: subjects.map((row, i) => (i === 2 ? { ...row, a: null } : row)) },
  radarLabel: radars(angles(), radar({ label: true })),
  gridCircle: radars(grid({ gridType: 'circle' }), radii(), radar()),
  gridOwn: radars(grid({ polarAngles: [0, 60, 200], polarRadius: [20, 50, 90], stroke: 'red', strokeDasharray: '3 3' }), radar()),
  gridNoLines: radars(grid({ radialLines: false }), angles(), radar()),
  angleInner: radars(angles({ orientation: 'inner' }), radar()),
  angleCircle: radars(angles({ axisLineType: 'circle' }), radar()),
  angleBare: radars(angles({ axisLine: false, tickLine: false }), radar()),
  angleNoTick: radars(angles({ tick: false }), radar()),
  angleStyled: radars(angles({ stroke: 'red', tickSize: 16, tickFormatter: (value: string) => value.slice(0, 2), tick: { fill: 'blue', fontSize: 10 } }), radar()),
  angleReversed: radars(grid(), angles({ reversed: true }), radar({ dot: true })),
  angleTicks: radars(angles({ ticks: ['Math', 'Physics'] }), radar()),
  radiusLeft: radars(radii({ orientation: 'left', angle: 90 }), radar()),
  radiusMiddle: radars(radii({ orientation: 'middle', angle: 45, tickCount: 3 }), radar()),
  radiusBare: radars(radii({ axisLine: false, tick: { fill: 'red' } }), radar()),
  radiusNoTick: radars(grid(), radii({ tick: false }), radar()),
  radiusDomain: radars(grid(), radii({ domain: [20, 'dataMax + 30'], stroke: 'green' }), radar()),
  radiusReversed: radars(grid(), radii({ reversed: true }), radar()),
  radiusTicks: radars(grid(), radii({ ticks: [0, 40, 120], tickFormatter: (value: number) => `${value}p` }), radar()),
  radiusLabel: radars(radii({ label: 'score' }), radar()),
  radarLegend: radars(radar({ name: 'Mike' }), radar({ dataKey: 'b', stroke: '#82ca9d', fill: '#82ca9d' }), { is: 'Legend' }),
  radarTooltip: { ...radars(grid(), angles(), radar({ name: 'Mike' }), radar({ dataKey: 'b', stroke: '#82ca9d', fill: '#82ca9d' }), TOOLTIP), hover: [[0.5, 0.25], [0.65, 0.4], [0.4, 0.75], [0.02, 0.02]] },
  radarTooltipNoAxis: { ...radars(radar({ activeDot: { r: 8, fill: 'red' } }), TOOLTIP), hover: [[0.5, 0.25], [0.65, 0.4]] },
};

const ages = [{ name: '18-24', uv: 31, pv: 24, fill: '#8884d8' }, { name: '25-29', uv: 26, pv: 45, fill: '#83a6ed' }, { name: '30-34', uv: 15, pv: 13, fill: '#8dd1e1' }, { name: '35-39', uv: 8, pv: 98, fill: '#82ca9d' }];
const plainAges = ages.map(({ name, uv, pv }) => ({ name, uv, pv }));
const bar = (inputs: Record<string, any> = {}): PolarPart => ({ is: 'RadialBar', dataKey: 'uv', fill: '#8884d8', ...inputs });
const bars = (...parts: PolarPart[]): PolarParityCase => ({ chart: 'radial-bar', width: 400, height: 300, data: plainAges, parts, hover: [] });

const RADIAL_BAR_CASES: Record<string, PolarParityCase> = {
  radialBarTickCount: bars(angles({ dataKey: undefined, type: 'number', tickCount: 7 }), bar()),
  radialBarOverflow: bars(angles({ dataKey: undefined, type: 'number', domain: [0, 20], allowDataOverflow: true }), bar()),
  radialBarAngleKey: bars(angles({ dataKey: 'pv', type: 'number' }), bar()),
  radialBarCategoryAngles: bars(angles({ dataKey: 'name' }), bar()),
  radialBarTooltipItem: { ...bars(bar({ name: 'share' }), bar({ dataKey: 'pv', fill: '#82ca9d' }), { is: 'Tooltip', shared: false }), hover: [[0.5, 0.131], [0.737, 0.445], [0.5, 0.9]] },
  radialBar: bars(bar()),
  radialBarRing: { ...bars(bar()), inputs: { innerRadius: '20%', outerRadius: '90%', cx: '40%', cy: 160 } },
  radialBarDataFill: { ...bars(bar()), data: ages },
  radialBarCells: bars(bar({ cells: ['red', 'green', 'blue', 'gold'] })),
  radialBarHalf: { ...bars(bar({ background: true })), inputs: { startAngle: 180, endAngle: 0 } },
  radialBarClockwise: { ...bars(bar()), inputs: { startAngle: 90, endAngle: -270 } },
  radialBarBackground: bars(bar({ background: true })),
  radialBarBackgroundStyled: bars(bar({ background: { fill: 'gold', stroke: 'red' } })),
  radialBarSize: { ...bars(bar()), inputs: { barSize: 10 } },
  radialBarOwnSize: bars(bar({ barSize: 12 }), bar({ dataKey: 'pv', fill: '#82ca9d' })),
  radialBarGaps: { ...bars(bar(), bar({ dataKey: 'pv', fill: '#82ca9d' })), inputs: { barGap: 2, barCategoryGap: '20%' } },
  radialBarMaxSize: bars(bar({ maxBarSize: 8 })),
  radialBarTwo: bars(bar(), bar({ dataKey: 'pv', fill: '#82ca9d' })),
  radialBarStacked: bars(bar({ stackId: 'a' }), bar({ dataKey: 'pv', fill: '#82ca9d', stackId: 'a' })),
  radialBarHidden: bars(bar(), bar({ dataKey: 'pv', fill: '#82ca9d', hide: true })),
  radialBarCorner: bars(bar({ cornerRadius: 6 })),
  radialBarCornerPercent: bars(bar({ cornerRadius: '50%' })),
  radialBarCornerForced: { ...bars(bar({ cornerRadius: 10, forceCornerRadius: true })), data: [{ name: 'A', uv: 1 }, { name: 'B', uv: 100 }] },
  radialBarCornerExternal: bars(bar({ cornerRadius: 6, cornerIsExternal: true })),
  radialBarMinPoint: { ...bars(bar({ minPointSize: 15 })), data: [{ name: 'A', uv: 1 }, { name: 'B', uv: 0 }, { name: 'C', uv: 100 }] },
  radialBarNegative: { ...bars(bar()), data: [{ name: 'A', uv: -10 }, { name: 'B', uv: 20 }] },
  radialBarNull: { ...bars(bar({ background: true })), data: [{ name: 'A', uv: null }, { name: 'B', uv: 20 }] },
  radialBarStroke: bars(bar({ stroke: 'black' })),
  radialBarMargin: { ...bars(bar()), inputs: { margin: { top: 40, right: 10, bottom: 0, left: 60 } } },
  radialBarAxes: bars(grid(), angles({ dataKey: undefined, type: 'number' }), radii({ type: 'category', dataKey: 'name' }), bar()),
  radialBarDomain: bars(angles({ dataKey: undefined, type: 'number', domain: [0, 100], tick: false }), bar({ background: true })),
  radialBarCircle: bars(grid({ gridType: 'circle' }), bar()),
  radialBarLabel: bars(bar({ label: true })),
  radialBarLabelStart: bars(bar({ label: { position: 'insideStart', fill: '#fff' } })),
  radialBarLabelInsideEnd: { ...bars(bar({ label: { position: 'insideEnd', fill: 'red' } })), inputs: { startAngle: 90, endAngle: -270 } },
  radialBarLabelEnd: bars(bar({ label: { position: 'end', offset: 10 } })),
  radialBarLabelList: bars(bar({ labelLists: [{ dataKey: 'name', position: 'outside' }] })),
  radialBarLegend: { ...bars(bar(), { is: 'Legend' }), data: ages },
  radialBarLegendTwo: bars(bar({ name: 'first' }), bar({ dataKey: 'pv', fill: '#82ca9d' }), { is: 'Legend' }),
  radialBarTooltip: { ...bars(bar({ name: 'share' }), bar({ dataKey: 'pv', fill: '#82ca9d' }), TOOLTIP), hover: [[0.55, 0.45], [0.7, 0.5], [0.5, 0.15], [0.02, 0.02]] },
  radialBarTooltipAxis: { ...bars(radii({ type: 'category', dataKey: 'name' }), bar(), TOOLTIP), hover: [[0.6, 0.45]], inputs: { startAngle: 180, endAngle: 0 } },
};

const steps = [{ name: 'Seen', v: 100, w: 45, fill: '#8884d8' }, { name: 'Clicked', v: 80, w: 100, fill: '#83a6ed' }, { name: 'Asked', v: 50, w: 20, fill: '#8dd1e1' }, { name: 'Bought', v: 26, w: 60, fill: '#82ca9d' }];
const funnel = (inputs: Record<string, any> = {}): PolarPart => ({ is: 'Funnel', data: steps, dataKey: 'v', ...inputs });
const funnels = (...parts: PolarPart[]): PolarParityCase => ({ chart: 'funnel', width: 400, height: 300, parts, hover: [] });

const FUNNEL_CASES: Record<string, PolarParityCase> = {
  funnel: funnels(funnel()),
  funnelChartData: { ...funnels(funnel({ data: undefined })), data: steps },
  funnelPlain: funnels(funnel({ data: steps.map(({ name, v }) => ({ name, v })) })),
  funnelFill: funnels(funnel({ data: steps.map(({ name, v }) => ({ name, v })), fill: 'gold', stroke: 'red' })),
  funnelCells: funnels(funnel({ cells: ['red', 'green', 'blue', 'gold'] })),
  funnelRectangle: funnels(funnel({ lastShapeType: 'rectangle' })),
  funnelReversed: funnels(funnel({ reversed: true })),
  funnelReversedRectangle: funnels(funnel({ reversed: true, lastShapeType: 'rectangle' })),
  funnelUnsorted: funnels(funnel({ dataKey: 'w' })),
  funnelWidth: funnels(funnel({ width: 200 })),
  funnelWidthPercent: funnels(funnel({ width: '60%' })),
  funnelMargin: { ...funnels(funnel()), inputs: { margin: { top: 20, right: 40, bottom: 10, left: 60 } } },
  funnelRange: funnels(funnel({ data: [{ name: 'A', v: 90 }, { name: 'B', v: 60 }, { name: 'C', v: [30, 10] }] })),
  funnelZero: funnels(funnel({ data: [{ name: 'A', v: 90 }, { name: 'B', v: 0 }, { name: 'C', v: 30 }] })),
  funnelNull: funnels(funnel({ data: [{ name: 'A', v: 90 }, { name: 'B', v: null }, { name: 'C', v: 30 }] })),
  funnelOne: funnels(funnel({ data: [{ name: 'A', v: 90 }] })),
  funnelHidden: funnels(funnel({ hide: true })),
  funnelTwo: funnels(funnel(), funnel({ dataKey: 'w', width: 120 })),
  funnelLabel: funnels(funnel({ label: true })),
  funnelLabelStyled: funnels(funnel({ label: { position: 'right', fill: '#000' } })),
  funnelLabelReversed: funnels(funnel({ label: true, reversed: true })),
  funnelLabelLists: funnels(funnel({ labelLists: [{ position: 'right', fill: '#000', dataKey: 'name' }, { position: 'left', dataKey: 'v' }] })),
  funnelLegend: funnels(funnel({ name: 'steps' }), { is: 'Legend' }),
  funnelLegendTwo: funnels(funnel(), funnel({ dataKey: 'w', fill: 'red' }), { is: 'Legend' }),
  funnelTooltip: { ...funnels(funnel(), TOOLTIP), hover: [[0.5, 0.1], [0.5, 0.6], [0.5, 0.9], [0.02, 0.5]] },
  funnelTooltipPlain: { ...funnels(funnel({ data: steps.map(({ name, v }) => ({ name, v })), name: 'steps' }), TOOLTIP), hover: [[0.5, 0.4]] },
  funnelTooltipReversed: { ...funnels(funnel({ reversed: true, width: 240 }), TOOLTIP), hover: [[0.5, 0.9], [0.5, 0.4]] },
};

const files = [
  { name: 'axis', children: [{ name: 'Axes', size: 1302 }, { name: 'Axis', size: 24593 }, { name: 'AxisGridLine', size: 652 }, { name: 'AxisLabel', size: 636 }, { name: 'CartesianAxes', size: 6703 }] },
  { name: 'controls', children: [{ name: 'Anchor', size: 2138 }, { name: 'Click', size: 3824 }, { name: 'Control', size: 1353 }, { name: 'Lists', children: [{ name: 'List', size: 4665 }, { name: 'Drag', size: 2649 }] }] },
  { name: 'data', children: [{ name: 'Data', size: 20544 }, { name: 'Tree', size: 7147 }] },
  { name: 'events', size: 9000 },
];
const numbers = [{ name: 'A', value: 400 }, { name: 'B', value: 300 }, { name: 'C', value: 200 }, { name: 'D', value: 100 }, { name: 'E', value: 50 }];
const treemap = (inputs: Record<string, any> = {}, ...parts: PolarPart[]): PolarParityCase =>
  ({ chart: 'treemap', width: 400, height: 300, data: numbers, inputs, parts, hover: [] });

const TREEMAP_CASES: Record<string, PolarParityCase> = {
  treemap: treemap(),
  treemapUnsorted: { ...treemap(), data: [numbers[3], numbers[0], numbers[4], numbers[1]] },
  treemapTall: { ...treemap(), width: 200, height: 400 },
  treemapDeep: { ...treemap({ dataKey: 'size' }), data: files },
  treemapNameKey: { ...treemap({ dataKey: 'amount', nameKey: 'title' }), data: [{ title: 'First', amount: 5 }, { title: 'Second', amount: 3 }] },
  treemapRatio: { ...treemap({ dataKey: 'size', aspectRatio: 4 / 3 }), data: files },
  treemapFill: { ...treemap({ dataKey: 'size', fill: '#8884d8', stroke: 'red' }), data: files },
  treemapOwnFill: { ...treemap(), data: numbers.map((row, i) => (i % 2 ? row : { ...row, fill: 'gold' })) },
  treemapColors: { ...treemap({ dataKey: 'size', colorPanel: ['red', 'green', 'blue'] }), data: files },
  treemapZero: { ...treemap(), data: [...numbers.slice(0, 2), { name: 'Z', value: 0 }, { name: 'N', value: -5 }] },
  treemapNest: { ...treemap({ dataKey: 'size', type: 'nest' }), data: files },
  treemapTooltip: { ...treemap({ dataKey: 'size' }, TOOLTIP), data: files, hover: [[0.1, 0.1], [0.9, 0.9], [0.5, 0.95]] },
  treemapTooltipFill: { ...treemap({ fill: 'green' }, TOOLTIP), hover: [[0.2, 0.5], [0.95, 0.95]] },
};

const flows = {
  nodes: ['Visit', 'Direct-Favourite', 'Page-Click', 'Detail-Favourite', 'Lost'].map(name => ({ name })),
  links: [[0, 1, 3728.3], [0, 2, 354170], [2, 3, 62429], [2, 4, 291741]].map(([source, target, value]) => ({ source, target, value })),
};
const crossing = {
  nodes: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'].map(name => ({ name, title: `${name}${name}` })),
  links: [[0, 3, 10], [0, 4, 20], [1, 3, 5], [1, 5, 25], [2, 4, 15], [2, 5, 5], [3, 6, 12], [4, 6, 8], [4, 7, 22], [5, 7, 30], [0, 7, 6]].map(([source, target, value]) => ({ source, target, value })),
};
const sankey = (inputs: Record<string, any> = {}, ...parts: PolarPart[]): PolarParityCase => ({ chart: 'sankey', width: 500, height: 300, data: flows, inputs, parts, hover: [] });

const SANKEY_CASES: Record<string, PolarParityCase> = {
  sankey: sankey(),
  sankeyCrossing: { ...sankey(), data: crossing },
  sankeyUnsorted: { ...sankey({ sort: false }), data: crossing },
  sankeyFewRounds: { ...sankey({ iterations: 2 }), data: crossing },
  sankeySizes: { ...sankey({ nodeWidth: 24, nodePadding: 30, linkCurvature: 0.2 }), data: crossing },
  sankeyMargin: { ...sankey({ margin: { top: 20, right: 60, bottom: 40, left: 10 } }), data: crossing },
  sankeyLook: sankey({ link: { stroke: '#77c878' }, node: { fill: 'gold', stroke: 'red', strokeWidth: 2 } }),
  sankeyOneLink: { ...sankey(), data: { nodes: [{ name: 'A' }, { name: 'B' }], links: [{ source: 0, target: 1, value: 5 }] } },
  sankeyTooltip: { ...sankey({}, TOOLTIP), hover: [[0.015, 0.5], [0.25, 0.4], [0.985, 0.5], [0.5, 0.985]] },
  sankeyTooltipCrossing: { ...sankey({}, TOOLTIP), data: crossing, hover: [[0.015, 0.3], [0.17, 0.8]] },
};

const meals = {
  name: 'Food', value: 100, children: [
    { name: 'Fruit', value: 50, fill: '#8fbc8f', children: [{ name: 'Apple', value: 30 }, { name: 'Pear', value: 20, fill: 'gold', children: [{ name: 'Green', value: 12 }] }] },
    { name: 'Meat', value: 30, children: [{ name: 'Beef', value: 18 }, { name: 'Pork', value: 7 }] },
    { name: 'Bread', value: 20, fill: 'brown' },
  ],
};
const sunburst = (inputs: Record<string, any> = {}, ...parts: PolarPart[]): PolarParityCase => ({ chart: 'sunburst', width: 400, height: 300, data: meals, inputs, parts, hover: [] });

const SUNBURST_CASES: Record<string, PolarParityCase> = {
  sunburst: sunburst(),
  sunburstFlat: { ...sunburst(), data: { name: 'All', value: 10, children: [{ name: 'A', value: 6 }, { name: 'B', value: 4, fill: 'red' }] } },
  sunburstSized: sunburst({ innerRadius: 20, outerRadius: 100, cx: 150, cy: 120 }),
  sunburstPadding: sunburst({ padding: 6, ringPadding: 10, stroke: 'black', fill: 'teal' }),
  sunburstHalf: sunburst({ startAngle: 0, endAngle: 180 }),
  sunburstTurned: sunburst({ startAngle: 90, endAngle: 360 }),
  sunburstText: sunburst({ textOptions: { fill: 'red', fontSize: 20 } }),
  sunburstDataKey: { ...sunburst({ dataKey: 'amount' }), data: { name: 'All', amount: 10, children: [{ name: 'A', amount: 6 }, { name: 'B', amount: 4 }] } },
  sunburstTooltip: { ...sunburst({}, TOOLTIP), hover: [[0.67, 0.4], [0.5, 0.8], [0.6, 0.12], [0.5, 0.5]] },
  sunburstTooltipFill: { ...sunburst({ fill: 'teal' }, TOOLTIP), hover: [[0.67, 0.4]] },
};

const titled = [{ name: 'A', title: 'first', v: 10 }, { name: 'B', title: 'second', v: 6 }];
/** More nodes in a column than fit with their padding */
const crowded = {
  nodes: Array.from({ length: 24 }, (_, i) => ({ name: `N${i}` })),
  links: Array.from({ length: 36 }, (_, i) => ({ source: i % 12, target: 12 + ((i * 5) % 12), value: 1 + (i % 5) })),
};
const looks = [{ fill: 'red' }, { stroke: 'blue', strokeWidth: 3 }, { fill: 'gold', opacity: 0.5 }];

export const POLAR_CASES: Record<string, PolarParityCase> = {
  radialBarTooltipItemStacked: { ...bars(bar({ stackId: 'a' }), bar({ dataKey: 'pv', fill: '#82ca9d', stackId: 'a' }), { is: 'Tooltip', shared: false }), hover: [[0.5, 0.131], [0.4, 0.2]] },
  sankeyCrowded: { ...sankey({ nodePadding: 60 }), data: crowded },
  sankeyRowFill: { ...sankey(), data: { ...flows, nodes: flows.nodes.map(node => ({ ...node, fill: 'red' })) } },
  funnelNegative: funnels(funnel({ data: [{ name: 'A', v: 10 }, { name: 'B', v: -4 }, { name: 'C', v: 6 }, { name: 'D', v: 3 }] })),
  funnelLabelNameKey: { ...funnels(funnel({ nameKey: 'title', label: true, data: titled }), TOOLTIP), hover: [[0.5, 0.1]] },
  funnelTooltipNameless: { ...funnels(funnel({ data: [{ v: 10 }, { v: 6 }] }), TOOLTIP), hover: [[0.5, 0.1]] },
  treemapTooltipNameless: { ...treemap({}, TOOLTIP), data: [{ value: 10 }, { value: 6 }], hover: [[0.1, 0.1]] },
  sunburstTooltipNameless: { ...sunburst({}, TOOLTIP), data: { value: 10, children: [{ value: 6 }, { value: 4 }] }, hover: [[0.6, 0.8]] },
  sunburstTiny: { ...sunburst(), width: 80, height: 60 },
  treemapEmpty: { ...treemap(), data: [] },
  pieCellLooks: pies(pie({ cells: looks })),
  radialBarCellLooks: bars(bar({ cells: looks })),
  funnelCellLooks: funnels(funnel({ cells: looks })),
  ...SUNBURST_CASES,
  ...SANKEY_CASES,
  ...TREEMAP_CASES,
  ...FUNNEL_CASES,
  ...RADIAL_BAR_CASES,
  ...RADAR_CASES,
  pie: pies(pie()),
  pieChartData: { ...pies({ is: 'Pie', dataKey: 'v' }), data },
  pieRing: pies(pie({ innerRadius: 40, outerRadius: 80 })),
  piePercent: pies(pie({ cx: '30%', cy: '60%', innerRadius: '20%', outerRadius: '50%' })),
  pieHalf: pies(pie({ startAngle: 180, endAngle: 0 })),
  pieClockwise: pies(pie({ startAngle: 90, endAngle: -270 })),
  piePadding: pies(pie({ innerRadius: 40, paddingAngle: 5 })),
  piePaddingPart: pies(pie({ innerRadius: 40, paddingAngle: 5, startAngle: 20, endAngle: 200 })),
  pieMinAngle: pies(pie({ minAngle: 30, data: [{ name: 'A', v: 990 }, { name: 'B', v: 5 }, { name: 'C', v: 0 }, { name: 'D', v: 5 }] })),
  // Without padding: recharts adds it for the zero too while drawing, away from its own angles and labels
  pieZero: pies(pie({ data: [{ name: 'A', v: 3 }, { name: 'B', v: 0 }, { name: 'C', v: null }, { name: 'D', v: 5 }] })),
  pieOne: pies(pie({ data: data.slice(0, 1), paddingAngle: 5 })),
  pieAllZero: pies(pie({ data: [{ name: 'A', v: 0 }, { name: 'B', v: 0 }] })),
  pieCorner: pies(pie({ innerRadius: 40, cornerRadius: 10 })),
  pieCells: pies(pie({ cells: ['red', 'green', 'blue', 'gold'] })),
  pieDataFill: pies(pie({ data: data.map((row, i) => ({ ...row, fill: ['red', 'green', 'blue', 'gold'][i] })) })),
  pieStyled: pies(pie({ fill: '#82ca9d', stroke: 'black', strokeWidth: 3 })),
  pieTwo: pies(pie({ outerRadius: 50, fill: '#8884d8' }), pie({ dataKey: 'w', innerRadius: 60, outerRadius: 80, fill: '#82ca9d', label: true })),
  pieHidden: pies(pie({ hide: true }), pie({ dataKey: 'w', outerRadius: 40 })),
  pieMargin: { ...pies(pie()), inputs: { margin: { top: 40, right: 10, bottom: 0, left: 60 } } },
  pieLabel: pies(pie({ label: true })),
  pieLabelNoLine: pies(pie({ label: true, labelLine: false, outerRadius: 80, fill: '#82ca9d' })),
  pieLabelStyled: pies(pie({ label: { fill: 'red', offsetRadius: 40 }, labelLine: { stroke: 'blue' }, outerRadius: 70 })),
  pieLabelCells: pies(pie({ label: true, outerRadius: 80, cells: ['red', 'green', 'blue', 'gold'] })),
  pieLabelList: pies(pie({ labelLists: [{ dataKey: 'name' }] })),
  pieLabelListOutside: pies(pie({ outerRadius: 80, labelLists: [{ dataKey: 'name', position: 'outside', offset: 12 }] })),
  pieLegend: pies(pie({ cells: ['red', 'green', 'blue', 'gold'] }), { is: 'Legend' }),
  pieLegendType: pies(pie({ legendType: 'circle' }), { is: 'Legend', verticalAlign: 'top' }),
  pieTooltip: { ...pies(pie(), TOOLTIP), hover: [[0.6, 0.35], [0.35, 0.5], [0.02, 0.02]] },
  pieTooltipTwo: { ...pies(pie({ outerRadius: 50 }), pie({ dataKey: 'w', innerRadius: 60, outerRadius: 80, name: 'ignored' }), TOOLTIP), hover: [[0.55, 0.4], [0.5, 0.26]] },
};
