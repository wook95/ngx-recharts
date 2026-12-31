import { ParityAxis } from './line-chart.cases';

/** Inputs shared by the original recharts capture and the Angular parity spec, see line-chart.cases.ts. */
export interface ParityScatter {
  dataKey?: string;
  name?: string;
  data?: ScatterParityCase['data'];
  xAxisId?: string | number;
  yAxisId?: string | number;
  zAxisId?: string | number;
  line?: boolean;
  lineType?: 'joint' | 'fitting';
  lineJointType?: 'linear' | 'monotone' | 'step';
  shape?: 'circle' | 'cross' | 'diamond' | 'square' | 'star' | 'triangle' | 'wye';
  hide?: boolean;
}

type ScatterAxis = ParityAxis & { name?: string; unit?: string };

export interface ScatterParityCase {
  width: number;
  height: number;
  margin: { top: number; right: number; bottom: number; left: number };
  data?: Record<string, string | number | null>[];
  xAxes: ScatterAxis[];
  yAxes: ScatterAxis[];
  zAxes?: { id?: string | number; dataKey?: string; range?: [number, number]; domain?: [number | string, number | string]; name?: string; unit?: string; type?: 'number' | 'category' }[];
  scatters: ParityScatter[];
}

const margin = { top: 20, right: 30, bottom: 12, left: 15 };
const first = [
  { x: 100, y: 200, z: 200, w: 3, name: 'A' },
  { x: 120, y: 100, z: 260, w: 9, name: 'B' },
  { x: 170, y: 300, z: 400, w: 5, name: 'C' },
  { x: 140, y: 250, z: 280, w: 12, name: 'D' },
  { x: 150, y: 400, z: 500, w: 7, name: 'E' },
];
const second = [
  { x: 210, y: 260, z: 240, w: 4, name: 'F' },
  { x: 240, y: 290, z: 220, w: 6, name: 'G' },
  { x: 190, y: 390, z: 250, w: 15, name: 'H' },
];
const negative = [{ x: -40, y: 30, z: 10 }, { x: 25, y: -60, z: 30 }, { x: 60, y: 45, z: 20 }];
const gaps = [{ x: 10, y: 5, z: 4 }, { x: null, y: 9, z: 8 }, { x: 30, y: null, z: 6 }, { x: 45, y: 14, z: null }];

const base: ScatterParityCase = {
  width: 600, height: 400, margin,
  xAxes: [{ type: 'number', dataKey: 'x' }], yAxes: [{ type: 'number', dataKey: 'y' }],
  scatters: [{ name: 'one', data: first }],
};
const two = [{ name: 'one', data: first }, { name: 'two', data: second }];

export const SCATTER_CHART_CASES: Record<string, ScatterParityCase> = {
  ownData: base,
  chartData: { ...base, data: first, scatters: [{ name: 'one' }] },
  twoSeries: { ...base, scatters: two },
  mixedData: { ...base, data: first, scatters: [{ name: 'one' }, { name: 'two', data: second }] },
  named: { ...base, xAxes: [{ type: 'number', dataKey: 'x', name: 'stature', unit: 'cm' }], yAxes: [{ type: 'number', dataKey: 'y', name: 'weight', unit: 'kg' }] },
  sized: { ...base, zAxes: [{ dataKey: 'z', range: [60, 400] }] },
  sizedNamed: { ...base, zAxes: [{ dataKey: 'z', range: [60, 400], name: 'score', unit: 'km' }], scatters: two },
  sizedCategories: { ...base, zAxes: [{ dataKey: 'z', type: 'category', range: [60, 400] }] },
  sizedDomain: { ...base, zAxes: [{ dataKey: 'z', range: [20, 200], domain: [0, 1000] }] },
  sizedDataDomain: { ...base, zAxes: [{ dataKey: 'z', range: [20, 200], domain: ['dataMin', 'dataMax'] }] },
  sizedDefaultRange: { ...base, zAxes: [{ dataKey: 'z' }] },
  sizedConstant: { ...base, zAxes: [{ range: [150, 300] }] },
  sizedChartData: { ...base, data: first, zAxes: [{ dataKey: 'z', range: [60, 400] }], scatters: [{ name: 'one' }] },
  twoZAxes: { ...base, zAxes: [{ id: 'a', dataKey: 'z', range: [60, 400] }, { id: 'b', dataKey: 'w', range: [50, 150] }], scatters: [{ ...two[0], zAxisId: 'a' }, { ...two[1], zAxisId: 'b' }] },
  negative: { ...base, scatters: [{ name: 'one', data: negative }] },
  gaps: { ...base, zAxes: [{ dataKey: 'z', range: [60, 400] }], scatters: [{ name: 'one', data: gaps }] },
  gapsLine: { ...base, scatters: [{ name: 'one', data: gaps, line: true }] },
  categoryX: { ...base, xAxes: [{ dataKey: 'name' }] },
  categoryXTwo: { ...base, xAxes: [{ dataKey: 'name' }], scatters: two },
  categoryXNoKey: { ...base, data: first, xAxes: [{}], scatters: [{ name: 'one' }] },
  categoryY: { ...base, yAxes: [{ type: 'category', dataKey: 'name', width: 60 }] },
  dataKeyOnly: { ...base, data: first, xAxes: [{ dataKey: 'name' }], yAxes: [{}], scatters: [{ dataKey: 'y' }, { dataKey: 'z', name: 'depth' }] },
  noAxes: { ...base, data: first, xAxes: [], yAxes: [], scatters: [{ dataKey: 'y', name: 'one' }] },
  dualY: { ...base, yAxes: [{ id: 'left', type: 'number', dataKey: 'y' }, { id: 'right', type: 'number', dataKey: 'z', orientation: 'right' }], scatters: [{ ...two[0], yAxisId: 'left' }, { ...two[1], yAxisId: 'right' }] },
  domains: { ...base, xAxes: [{ type: 'number', dataKey: 'x', domain: ['dataMin', 'dataMax'] }], yAxes: [{ type: 'number', dataKey: 'y', domain: [0, 500] }] },
  reversed: { ...base, xAxes: [{ type: 'number', dataKey: 'x', reversed: true }], yAxes: [{ type: 'number', dataKey: 'y', reversed: true }] },
  joint: { ...base, scatters: [{ ...two[0], line: true }] },
  jointMonotone: { ...base, scatters: [{ ...two[0], line: true, lineJointType: 'monotone' }] },
  fitting: { ...base, scatters: [{ ...two[0], line: true, lineType: 'fitting' }, two[1]] },
  shapes: { ...base, scatters: [{ ...two[0], shape: 'star' }, { ...two[1], shape: 'triangle' }] },
  shapesMore: { ...base, zAxes: [{ range: [200, 200] }], scatters: [{ ...two[0], shape: 'diamond' }, { ...two[1], shape: 'wye' }] },
  shapesLast: { ...base, zAxes: [{ range: [200, 200] }], scatters: [{ ...two[0], shape: 'square' }, { ...two[1], shape: 'cross' }] },
  hidden: { ...base, scatters: [two[0], { ...two[1], hide: true }] },
  resized: { ...base, width: 420, height: 260 },
  newData: { ...base, scatters: [{ name: 'one', data: second }] },
};

/**
 * recharts cuts the number of the hovered point down to the rows of all scatters with own data
 * and lists the values of another point. Here the tooltip belongs to the hovered one.
 */
export const HOVERS_CUT_BY_RECHARTS: Record<string, number[]> = { mixedData: [3, 4] };
