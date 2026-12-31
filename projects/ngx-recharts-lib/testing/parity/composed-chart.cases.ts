import { ParityArea } from './area-chart.cases';
import { ParityAxis } from './line-chart.cases';

/** Inputs shared by the original recharts capture and the Angular parity spec, see line-chart.cases.ts. */
export interface ParityComposedItem extends Omit<ParityArea, 'data'> {
  kind: 'bar' | 'line' | 'area' | 'scatter';
  barSize?: number;
  data?: ComposedParityCase['data'];
}

export interface ComposedParityCase {
  width: number;
  height: number;
  margin: { top: number; right: number; bottom: number; left: number };
  data: Record<string, string | number | number[] | null>[];
  xAxes: ParityAxis[];
  yAxes: ParityAxis[];
  items: ParityComposedItem[];
  stackOffset?: 'none' | 'expand' | 'sign';
  barSize?: number;
  barGap?: number;
  barCategoryGap?: number | string;
}

const margin = { top: 20, right: 30, bottom: 12, left: 15 };
const data = [
  { name: 'A', a: 40, b: 24, c: 10, n: -30, g: 12, big: 900, v: 2, r: [10, 35] },
  { name: 'B', a: 30, b: 13, c: 22, n: 18, g: null, big: 1400, v: 5, r: [5, 20] },
  { name: 'C', a: 20, b: 58, c: 9, n: -12, g: 30, big: 700, v: 6, r: [15, 48] },
  { name: 'D', a: 27, b: 39, c: 31, n: 25, g: 8, big: 1100, v: 11, r: [22, 30] },
  { name: 'E', a: 18, b: 48, c: 17, n: -5, g: 21, big: 300, v: 14, r: [8, 41] },
];
const bar = (dataKey: string, more: Partial<ParityComposedItem> = {}): ParityComposedItem => ({ kind: 'bar', dataKey, ...more });
const line = (dataKey: string, more: Partial<ParityComposedItem> = {}): ParityComposedItem => ({ kind: 'line', dataKey, ...more });
const area = (dataKey: string, more: Partial<ParityComposedItem> = {}): ParityComposedItem => ({ kind: 'area', dataKey, ...more });
const scatter = (dataKey: string, more: Partial<ParityComposedItem> = {}): ParityComposedItem => ({ kind: 'scatter', dataKey, ...more });
const base: ComposedParityCase = {
  width: 600, height: 400, margin, data,
  xAxes: [{ dataKey: 'name' }], yAxes: [{}], items: [area('a'), bar('b'), line('c')],
};
const dual = [{ id: 'left' }, { id: 'right', orientation: 'right' as const }];

export const COMPOSED_CHART_CASES: Record<string, ComposedParityCase> = {
  all: base,
  barLine: { ...base, items: [bar('a'), line('b')] },
  lineFirst: { ...base, items: [line('b'), bar('a')] },
  areaBar: { ...base, items: [area('b'), bar('a')] },
  areaLine: { ...base, items: [area('a'), line('b')] },
  linesOnly: { ...base, items: [line('a'), line('b')] },
  twoBars: { ...base, items: [bar('a'), bar('b'), line('c')] },
  stackedBars: { ...base, items: [bar('a', { stackId: 's' }), bar('b', { stackId: 's' }), line('c')] },
  stackedAreas: { ...base, items: [area('a', { stackId: 's' }), area('b', { stackId: 's' }), bar('c')] },
  separateStacks: { ...base, items: [area('a', { stackId: 'x' }), area('b', { stackId: 'x' }), bar('c', { stackId: 'y' }), bar('g', { stackId: 'y' })] },
  sharedStackId: { ...base, items: [area('a', { stackId: 's' }), bar('b', { stackId: 's' }), line('c')] },
  expand: { ...base, stackOffset: 'expand', items: [bar('a', { stackId: 's' }), bar('b', { stackId: 's' })] },
  sign: { ...base, stackOffset: 'sign', items: [bar('a', { stackId: 's' }), bar('n', { stackId: 's' }), line('c')] },
  negative: { ...base, items: [area('n'), bar('a'), line('n')] },
  nulls: { ...base, items: [area('g'), bar('g'), line('g')] },
  dualAxis: { ...base, yAxes: dual, items: [bar('a', { yAxisId: 'left' }), line('big', { yAxisId: 'right' })] },
  dualBars: { ...base, yAxes: dual, items: [bar('a', { yAxisId: 'left' }), bar('big', { yAxisId: 'right' }), area('b', { yAxisId: 'left' })] },
  hiddenBar: { ...base, items: [area('a'), bar('b', { hide: true }), line('c')] },
  hiddenLine: { ...base, items: [bar('a'), line('b', { hide: true })] },
  barSizes: { ...base, barSize: 20, barGap: 2, barCategoryGap: '20%', items: [bar('a'), bar('b', { barSize: 10 }), line('c')] },
  rangeArea: { ...base, items: [area('r'), line('a'), bar('c')] },
  reversedX: { ...base, xAxes: [{ dataKey: 'name', reversed: true }] },
  noXKey: { ...base, xAxes: [{}] },
  noAxes: { ...base, xAxes: [], yAxes: [] },
  numberX: { ...base, xAxes: [{ dataKey: 'v', type: 'number' }], items: [area('a'), line('b')] },
  numberXBars: { ...base, xAxes: [{ dataKey: 'v', type: 'number' }], items: [area('a'), bar('b'), line('c'), scatter('g')] },
  repeatedNames: { ...base, data: data.map((row, i) => ({ ...row, name: 'ABACB'[i] })), items: [bar('a'), scatter('b')] },
  scattersOwnData: { ...base, items: [bar('a'), scatter('b', { data: [data[2], data[0]] }), scatter('c', { data: [data[1], data[3]] })] },
  scatter: { ...base, items: [scatter('a'), line('b')] },
  scatterBar: { ...base, items: [bar('b'), scatter('a')] },
  everyKind: { ...base, items: [area('a'), bar('b'), line('c'), scatter('g')] },
  scatterNumberX: { ...base, xAxes: [{ dataKey: 'v', type: 'number' }], items: [line('b'), scatter('a')] },
  lineOwnData: { ...base, items: [area('a'), line('b', { data: data.map(row => ({ ...row, b: Number(row.b) * 2 })) })] },
  resized: { ...base, width: 420, height: 260 },
  newData: { ...base, data: data.map(row => ({ ...row, a: Number(row.a) * 3 })) },
};
