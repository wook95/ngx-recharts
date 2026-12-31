import { ParityAxis } from './line-chart.cases';

/** Inputs shared by the original recharts capture and the Angular parity spec, see line-chart.cases.ts. */
export interface ParityBar {
  dataKey: string;
  stackId?: string;
  xAxisId?: string | number;
  yAxisId?: string | number;
  hide?: boolean;
  barSize?: number;
  maxBarSize?: number;
}

export interface BarParityCase {
  width: number;
  height: number;
  margin: { top: number; right: number; bottom: number; left: number };
  data: Record<string, string | number | number[] | null>[];
  xAxes: (ParityAxis & { padding?: { left: number; right: number } })[];
  yAxes: (ParityAxis & { allowDataOverflow?: boolean })[];
  bars: ParityBar[];
  stackOffset?: 'none' | 'expand' | 'sign';
  barSize?: number;
  barGap?: number;
  barCategoryGap?: number | string;
}

const margin = { top: 20, right: 30, bottom: 12, left: 15 };
const data = [
  { name: 'A', a: 40, b: 24, c: 10, n: -30, g: 12 },
  { name: 'B', a: 30, b: 13, c: 22, n: 18, g: null },
  { name: 'C', a: 20, b: 58, c: 9, n: -12, g: 30 },
  { name: 'D', a: 27, b: 39, c: 31, n: 25, g: 8 },
  { name: 'E', a: 18, b: 48, c: 17, n: -5, g: 21 },
];
const base: BarParityCase = {
  width: 600, height: 400, margin, data,
  xAxes: [{ dataKey: 'name' }], yAxes: [{}], bars: [{ dataKey: 'a' }],
};
const grouped: BarParityCase = { ...base, bars: [{ dataKey: 'a' }, { dataKey: 'b' }] };
const stacked: BarParityCase = { ...base, bars: [{ dataKey: 'a', stackId: 's' }, { dataKey: 'b', stackId: 's' }] };
const signed = [{ dataKey: 'a', stackId: 's' }, { dataKey: 'n', stackId: 's' }, { dataKey: 'c', stackId: 's' }];

/** Rows at these places of a number x axis */
const placed = (places: number[]) => places.map((v, i) => ({ name: 'ABCDE'[i], a: [40, 30, 20, 27, 18][i], b: [24, 13, 58, 39, 48][i], v }));

export const BAR_CHART_CASES: Record<string, BarParityCase> = {
  range: { ...base, data: base.data.map((row: any, i: number) => ({ ...row, r: [[10, 35], [-5, 20], null, [48, 15], [22, 22]][i % 5] })), bars: [{ dataKey: 'r' }] },
  rangeBesidePlain: { ...base, data: base.data.map((row: any, i: number) => ({ ...row, r: [[10, 35], [5, 20], [15, 48]][i % 3], p: 12 + i })), bars: [{ dataKey: 'r' }, { dataKey: 'p' }] },
  single: base,
  grouped,
  stacked,
  stackedThree: { ...base, bars: ['a', 'b', 'c'].map(dataKey => ({ dataKey, stackId: 's' })) },
  twoStacks: {
    ...base,
    bars: [
      { dataKey: 'a', stackId: 's' }, { dataKey: 'b', stackId: 's' },
      { dataKey: 'c', stackId: 't' }, { dataKey: 'g', stackId: 't' },
    ],
  },
  // The plain bar comes first, recharts still gives the first place to the stack
  stackAndPlain: { ...base, bars: [{ dataKey: 'c' }, ...stacked.bars] },
  negativePlain: { ...base, bars: [{ dataKey: 'a' }, { dataKey: 'n' }] },
  negativeNone: { ...base, bars: signed },
  negativeSign: { ...base, bars: signed, stackOffset: 'sign' },
  expand: { ...stacked, stackOffset: 'expand' },
  nullStacked: { ...base, bars: [{ dataKey: 'a', stackId: 's' }, { dataKey: 'g', stackId: 's' }, { dataKey: 'c', stackId: 's' }] },
  nullGrouped: { ...base, bars: [{ dataKey: 'a' }, { dataKey: 'g' }] },
  yDomain: { ...stacked, yAxes: [{ domain: [0, 200] }] },
  yDomainClipped: { ...stacked, yAxes: [{ domain: [0, 50], allowDataOverflow: true }] },
  yDomainAboveZero: { ...base, yAxes: [{ domain: [10, 60], allowDataOverflow: true }] },
  dualAxisStacks: {
    ...base,
    yAxes: [{ id: 'left' }, { id: 'right', orientation: 'right' }],
    bars: [
      { dataKey: 'a', stackId: 's', yAxisId: 'left' }, { dataKey: 'b', stackId: 's', yAxisId: 'left' },
      { dataKey: 'c', stackId: 't', yAxisId: 'right' }, { dataKey: 'g', stackId: 't', yAxisId: 'right' },
    ],
  },
  sameStackOnTwoAxes: {
    ...base,
    yAxes: [{ id: 'left' }, { id: 'right', orientation: 'right' }],
    bars: [
      { dataKey: 'a', stackId: 's', yAxisId: 'left' }, { dataKey: 'b', stackId: 's', yAxisId: 'left' },
      { dataKey: 'c', stackId: 's', yAxisId: 'right' },
    ],
  },
  hiddenInStack: { ...base, bars: [{ dataKey: 'a', stackId: 's' }, { dataKey: 'b', stackId: 's', hide: true }, { dataKey: 'c', stackId: 's' }] },
  hiddenInGroup: { ...base, bars: [{ dataKey: 'a' }, { dataKey: 'b', hide: true }, { dataKey: 'c' }] },
  barSizeChart: { ...grouped, barSize: 20 },
  barSizeOwn: { ...base, barSize: 20, bars: [{ dataKey: 'a', barSize: 12 }, { dataKey: 'b' }] },
  barSizeTooBig: { ...grouped, barSize: 80 },
  barSizeStack: { ...base, bars: [{ dataKey: 'a', stackId: 's', barSize: 30 }, { dataKey: 'b', stackId: 's' }, { dataKey: 'c', barSize: 10 }] },
  maxBarSize: { ...base, bars: [{ dataKey: 'a', maxBarSize: 15 }, { dataKey: 'b', maxBarSize: 15 }] },
  gaps: { ...grouped, barGap: 10, barCategoryGap: 5 },
  gapsPercent: { ...grouped, barGap: 0, barCategoryGap: '25%' },
  gapTooBig: { ...grouped, barGap: 100 },
  gapNegative: { ...grouped, barSize: 60, barGap: -30 },
  categoryGapTooBig: { ...grouped, barCategoryGap: '60%' },
  numericStackIds: { ...base, bars: [{ dataKey: 'a', stackId: '2' }, { dataKey: 'b', stackId: '1' }, { dataKey: 'c', stackId: '1' }] },
  nullAboveZero: { ...base, yAxes: [{ domain: [10, 60], allowDataOverflow: true }], bars: [{ dataKey: 'a' }, { dataKey: 'g' }] },
  zeroStack: { ...stacked, data: data.map(d => ({ ...d, a: 0, b: 0 })) },
  xPadding: { ...stacked, xAxes: [{ dataKey: 'name', padding: { left: 40, right: 20 } }] },
  xReversed: { ...grouped, xAxes: [{ dataKey: 'name', reversed: true }] },
  yReversed: { ...stacked, yAxes: [{ reversed: true }] },
  duplicateNames: { ...stacked, data: data.map((d, i) => ({ ...d, name: i === 3 ? 'A' : d.name })) },
  noAxes: { ...stacked, xAxes: [], yAxes: [] },
  singleRow: { ...stacked, data: data.slice(0, 1) },
  numberX: { ...base, data: placed([2, 5, 6, 11, 14]), xAxes: [{ dataKey: 'v', type: 'number' }], bars: [{ dataKey: 'a' }, { dataKey: 'b' }] },
  numberXUnsorted: { ...base, data: placed([11, 2, 14, 5, 8]), xAxes: [{ dataKey: 'v', type: 'number' }], bars: [{ dataKey: 'a' }] },
  numberXRepeated: { ...base, data: placed([2, 5, 5, 11, 14]), xAxes: [{ dataKey: 'v', type: 'number' }], bars: [{ dataKey: 'a' }] },
  numberXSingle: { ...base, data: placed([5]), xAxes: [{ dataKey: 'v', type: 'number' }], bars: [{ dataKey: 'a', maxBarSize: 30 }] },
  numberXSingleSized: { ...base, data: placed([5]), xAxes: [{ dataKey: 'v', type: 'number' }], barSize: 15, bars: [{ dataKey: 'a' }, { dataKey: 'b' }] },
  numberXRepeatedSized: { ...base, data: placed([2, 5, 5, 11, 14]), xAxes: [{ dataKey: 'v', type: 'number' }], bars: [{ dataKey: 'a', barSize: 15 }] },
  numberXRepeatedStack: { ...base, data: placed([2, 5, 5, 11, 14]), xAxes: [{ dataKey: 'v', type: 'number' }], barSize: 15, bars: [{ dataKey: 'a', stackId: 's' }, { dataKey: 'b', stackId: 's' }] },
  numberXStacked: { ...base, data: placed([1, 2, 3, 4, 5]), xAxes: [{ dataKey: 'v', type: 'number', reversed: true }], bars: [{ dataKey: 'a', stackId: 's' }, { dataKey: 'b', stackId: 's' }] },
  resized: { ...stacked, width: 450, height: 300 },
  newData: { ...stacked, data: data.slice(0, 4).map(d => ({ ...d, a: d.a * 3 })) },
};
