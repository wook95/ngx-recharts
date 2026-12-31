import { ComposedParityCase, ParityComposedItem } from './composed-chart.cases';

/** Charts with layout="vertical": categories run down the y axis, values along the x axis. See line-chart.cases.ts. */
export interface VerticalParityCase extends ComposedParityCase {
  chart: 'bar' | 'line' | 'area' | 'composed';
}

const margin = { top: 20, right: 30, bottom: 12, left: 15 };
const data = [
  { name: 'A', a: 40, b: 24, c: 10, n: -30, g: 12, big: 900, v: 2, r: [10, 35] },
  { name: 'B', a: 30, b: 13, c: 22, n: 18, g: null, big: 1400, v: 5, r: [5, 20] },
  { name: 'C', a: 20, b: 58, c: 9, n: -12, g: 30, big: 700, v: 6, r: [15, 48] },
  { name: 'D', a: 27, b: 39, c: 31, n: 25, g: 8, big: 1100, v: 11, r: [22, 30] },
  { name: 'E', a: 18, b: 48, c: 17, n: -5, g: 21, big: 300, v: 14, r: [8, 41] },
];
const item = (kind: ParityComposedItem['kind']) => (dataKey: string, more: Partial<ParityComposedItem> = {}): ParityComposedItem =>
  ({ kind, dataKey, ...more });
const [bar, line, area, scatter] = [item('bar'), item('line'), item('area'), item('scatter')];
const s = { stackId: 's' };
const base = {
  width: 600, height: 400, margin, data,
  xAxes: [{ type: 'number' as const }], yAxes: [{ type: 'category' as const, dataKey: 'name' }],
};
const twoValueAxes = [{ id: 'low', type: 'number' as const }, { id: 'high', type: 'number' as const, orientation: 'top' as const }];

export const VERTICAL_LAYOUT_CASES: Record<string, VerticalParityCase> = {
  bar: { ...base, chart: 'bar', items: [bar('a')] },
  barTwo: { ...base, chart: 'bar', items: [bar('a'), bar('b')] },
  barStacked: { ...base, chart: 'bar', items: [bar('a', s), bar('b', s)] },
  barMixed: { ...base, chart: 'bar', items: [bar('a', s), bar('b', s), bar('c')] },
  barNegative: { ...base, chart: 'bar', items: [bar('n'), bar('a')] },
  barExpand: { ...base, chart: 'bar', stackOffset: 'expand', items: [bar('a', s), bar('b', s)] },
  barSign: { ...base, chart: 'bar', stackOffset: 'sign', items: [bar('a', s), bar('n', s)] },
  barNulls: { ...base, chart: 'bar', items: [bar('g'), bar('b')] },
  barSizes: { ...base, chart: 'bar', barSize: 20, barGap: 2, items: [bar('a'), bar('b', { barSize: 10 })] },
  barCategoryGap: { ...base, chart: 'bar', barCategoryGap: '30%', items: [bar('a'), bar('b')] },
  barHidden: { ...base, chart: 'bar', items: [bar('a'), bar('b', { hide: true })] },
  barReversed: { ...base, chart: 'bar', xAxes: [{ type: 'number', reversed: true }], yAxes: [{ type: 'category', dataKey: 'name', reversed: true }], items: [bar('a'), bar('b')] },
  barTwoValueAxes: { ...base, chart: 'bar', xAxes: twoValueAxes, items: [bar('a', { xAxisId: 'low' }), bar('big', { xAxisId: 'high' })] },
  barNumberY: { ...base, chart: 'bar', yAxes: [{ type: 'number', dataKey: 'v' }], items: [bar('a'), bar('b')] },
  barRightAxis: { ...base, chart: 'bar', yAxes: [{ type: 'category', dataKey: 'name', orientation: 'right' }], items: [bar('a')] },
  barResized: { ...base, chart: 'bar', width: 420, height: 260, items: [bar('a'), bar('b')] },
  barNewData: { ...base, chart: 'bar', data: data.map(row => ({ ...row, a: row.a * 3 })), items: [bar('a'), bar('b')] },
  barRange: { ...base, chart: 'bar', items: [bar('r'), bar('a')] },
  barPadding: { ...base, chart: 'bar', yAxes: [{ type: 'category', dataKey: 'name', padding: { top: 30, bottom: 10 } }], items: [bar('a')] },
  barRepeatedY: { ...base, chart: 'bar', barSize: 15, yAxes: [{ type: 'number', dataKey: 'v' }], data: data.map((row, i) => ({ ...row, v: [2, 5, 5, 11, 14][i] })), items: [bar('a')] },
  line: { ...base, chart: 'line', items: [line('a')] },
  lineTwo: { ...base, chart: 'line', items: [line('a'), line('n')] },
  lineNulls: { ...base, chart: 'line', items: [line('g')] },
  lineConnected: { ...base, chart: 'line', items: [line('g', { connectNulls: true })] },
  lineMonotone: { ...base, chart: 'line', items: [line('b', { type: 'monotone' })] },
  lineNumberY: { ...base, chart: 'line', yAxes: [{ type: 'number', dataKey: 'v' }], items: [line('a')] },
  area: { ...base, chart: 'area', items: [area('a')] },
  areaMonotone: { ...base, chart: 'area', items: [area('b', { type: 'monotone' })] },
  areaStacked: { ...base, chart: 'area', items: [area('a', s), area('b', s)] },
  areaExpand: { ...base, chart: 'area', stackOffset: 'expand', items: [area('a', s), area('b', s)] },
  areaNegative: { ...base, chart: 'area', items: [area('n')] },
  areaNulls: { ...base, chart: 'area', items: [area('g')] },
  areaRange: { ...base, chart: 'area', items: [area('r')] },
  areaBaseValue: { ...base, chart: 'area', items: [area('n', { baseValue: 'dataMin' })] },
  composed: { ...base, chart: 'composed', items: [area('a'), bar('b'), line('c')] },
  composedScatter: { ...base, chart: 'composed', items: [bar('b'), scatter('a')] },
  composedOwnData: { ...base, chart: 'composed', items: [bar('b'), scatter('a', { data: data.slice(1, 4) })] },
  composedNoBars: { ...base, chart: 'composed', items: [area('a'), line('b')] },
  composedStacked: { ...base, chart: 'composed', items: [bar('a', s), bar('b', s), line('c')] },
  composedTwoValueAxes: { ...base, chart: 'composed', xAxes: twoValueAxes, items: [bar('a', { xAxisId: 'low' }), line('big', { xAxisId: 'high' })] },
};
