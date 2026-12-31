import { ParityAxis } from './line-chart.cases';

/** Inputs shared by the original recharts capture and the Angular parity spec, see line-chart.cases.ts. */
export interface ParityArea {
  dataKey: string;
  stackId?: string;
  xAxisId?: string | number;
  yAxisId?: string | number;
  type?: 'linear' | 'monotone' | 'natural' | 'basis' | 'bump' | 'step' | 'stepBefore' | 'stepAfter';
  connectNulls?: boolean;
  baseValue?: number | 'dataMin' | 'dataMax';
  hide?: boolean;
  dot?: boolean;
  data?: AreaParityCase['data'];
}

export interface AreaParityCase {
  width: number;
  height: number;
  margin: { top: number; right: number; bottom: number; left: number };
  data: Record<string, string | number | number[] | null>[];
  xAxes: ParityAxis[];
  yAxes: (ParityAxis & { allowDataOverflow?: boolean })[];
  areas: ParityArea[];
  stackOffset?: 'none' | 'expand' | 'sign' | 'silhouette' | 'wiggle';
}

const margin = { top: 20, right: 30, bottom: 12, left: 15 };
const data = [
  { name: 'A', a: 40, b: 24, c: 10, n: -30, g: 12, r: [10, 35] },
  { name: 'B', a: 30, b: 13, c: 22, n: 18, g: null, r: [5, 20] },
  { name: 'C', a: 20, b: 58, c: 9, n: -12, g: 30, r: [15, 48] },
  { name: 'D', a: 27, b: 39, c: 31, n: 25, g: 8, r: [22, 30] },
  { name: 'E', a: 18, b: 48, c: 17, n: -5, g: 21, r: [8, 41] },
];
const base: AreaParityCase = {
  width: 600, height: 400, margin, data,
  xAxes: [{ dataKey: 'name' }], yAxes: [{}], areas: [{ dataKey: 'a' }],
};
const stack = (...keys: string[]): ParityArea[] => keys.map(dataKey => ({ dataKey, stackId: 's' }));
const stacked: AreaParityCase = { ...base, areas: stack('a', 'b') };

/**
 * With a row that has no x, recharts 3.3.0 shows the first row and a cursor at 0 while the pointer is
 * at the right end. That is a defect of the original, so only the drawing is compared.
 */
export const AREA_CASES_WITHOUT_HOVER = ['numberXGap'];

export const AREA_CHART_CASES: Record<string, AreaParityCase> = {
  single: base,
  dots: { ...base, areas: [{ dataKey: 'a', dot: true }] },
  two: { ...base, areas: [{ dataKey: 'a' }, { dataKey: 'b' }] },
  noAxes: { ...stacked, xAxes: [], yAxes: [] },
  monotone: { ...base, areas: [{ dataKey: 'b', type: 'monotone' }] },
  natural: { ...base, areas: [{ dataKey: 'b', type: 'natural' }] },
  basis: { ...base, areas: [{ dataKey: 'b', type: 'basis' }] },
  bump: { ...base, areas: [{ dataKey: 'b', type: 'bump' }] },
  step: { ...base, areas: [{ dataKey: 'b', type: 'step' }] },
  stepBefore: { ...base, areas: [{ dataKey: 'b', type: 'stepBefore' }] },
  stepAfter: { ...base, areas: [{ dataKey: 'b', type: 'stepAfter' }] },
  stacked,
  stackedThree: { ...base, areas: stack('a', 'b', 'c') },
  stackedMonotone: { ...base, areas: stack('a', 'b').map(area => ({ ...area, type: 'monotone' as const })) },
  stackAndPlain: { ...base, areas: [{ dataKey: 'c' }, ...stack('a', 'b')] },
  twoStacks: { ...base, areas: [...stack('a', 'b'), { dataKey: 'c', stackId: 't' }, { dataKey: 'g', stackId: 't' }] },
  expand: { ...base, areas: stack('a', 'b', 'c'), stackOffset: 'expand' },
  sign: { ...base, areas: stack('a', 'n', 'c'), stackOffset: 'sign' },
  silhouette: { ...base, areas: stack('a', 'b', 'c'), stackOffset: 'silhouette' },
  wiggle: { ...base, areas: stack('a', 'b', 'c'), stackOffset: 'wiggle' },
  negativeStack: { ...base, areas: stack('a', 'n', 'c') },
  negative: { ...base, areas: [{ dataKey: 'n' }] },
  nullGap: { ...base, areas: [{ dataKey: 'g' }] },
  nullConnected: { ...base, areas: [{ dataKey: 'g', connectNulls: true }] },
  nullStacked: { ...base, areas: stack('a', 'g', 'c') },
  nullStackedConnected: { ...base, areas: stack('a', 'g', 'c').map(area => ({ ...area, connectNulls: true })) },
  baseValue: { ...base, areas: [{ dataKey: 'a', baseValue: 25 }] },
  baseDataMin: { ...base, areas: [{ dataKey: 'n', baseValue: 'dataMin' }] },
  baseDataMax: { ...base, areas: [{ dataKey: 'a', baseValue: 'dataMax' }] },
  range: { ...base, areas: [{ dataKey: 'r' }] },
  yDomain: { ...stacked, yAxes: [{ domain: [0, 200] }] },
  yDomainAboveZero: { ...base, yAxes: [{ domain: [10, 60], allowDataOverflow: true }] },
  yReversed: { ...stacked, yAxes: [{ reversed: true }] },
  xReversed: { ...stacked, xAxes: [{ dataKey: 'name', reversed: true }] },
  dualAxis: {
    ...base,
    yAxes: [{ id: 'left' }, { id: 'right', orientation: 'right' }],
    areas: [
      { dataKey: 'a', stackId: 's', yAxisId: 'left' }, { dataKey: 'b', stackId: 's', yAxisId: 'left' },
      { dataKey: 'c', stackId: 's', yAxisId: 'right' },
    ],
  },
  hidden: { ...base, areas: stack('a', 'b', 'c').map((area, i) => ({ ...area, hide: i === 1 })) },
  ownData: { ...base, data: [], areas: [{ dataKey: 'a', data }] },
  allHidden: { ...base, areas: [{ dataKey: 'a', hide: true }] },
  stackWithOwnData: { ...base, areas: [{ dataKey: 'a', stackId: 's' }, { dataKey: 'b', stackId: 's', data: [...data].reverse().slice(0, 3) }] },
  numberX: { ...base, xAxes: [{ dataKey: 'c', type: 'number' }], data: data.map((d, i) => ({ ...d, c: [1, 3, 4, 6, 9][i] })) },
  numberXGap: { ...base, xAxes: [{ dataKey: 'c', type: 'number' }], data: data.map((d, i) => ({ ...d, c: [1, 3, null, 6, 9][i] })) },
  emptyText: { ...base, data: data.map((d, i) => (i === 1 ? { ...d, a: '' } : d)) },
  numericTexts: { ...stacked, data: data.map(d => ({ ...d, a: String(d.a) })) },
  allNullConnected: { ...base, areas: stack('a', 'b').map(area => ({ ...area, connectNulls: true })), data: data.map(d => ({ ...d, a: null, b: null })) },
  duplicateNames: { ...stacked, data: data.map((d, i) => ({ ...d, name: i === 3 ? 'A' : d.name })) },
  singleRow: { ...stacked, data: data.slice(0, 1) },
  resized: { ...stacked, width: 450, height: 300 },
  newData: { ...stacked, data: data.map(d => ({ ...d, a: d.a * 3 })) },
};
