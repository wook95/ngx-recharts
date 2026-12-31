/**
 * Inputs shared by the original recharts capture (tools/parity/capture.mjs)
 * and the Angular parity spec. Both sides must render exactly these cases.
 */
export interface ParityAxis {
  padding?: { left?: number; right?: number; top?: number; bottom?: number };
  id?: string | number;
  dataKey?: string;
  type?: 'number' | 'category';
  orientation?: 'left' | 'right' | 'top' | 'bottom';
  domain?: [number | string, number | string];
  hide?: boolean;
  reversed?: boolean;
  width?: number;
  label?: string;
}

export interface ParityLine {
  dataKey: string;
  yAxisId?: string | number;
  xAxisId?: string | number;
  connectNulls?: boolean;
  hide?: boolean;
  /** Rows of this line only */
  data?: ParityCase['data'];
}

export interface ParityCase {
  width: number;
  height: number;
  margin: { top: number; right: number; bottom: number; left: number };
  data: Record<string, string | number | null>[];
  xAxes: ParityAxis[];
  yAxes: ParityAxis[];
  lines: ParityLine[];
}

const margin = { top: 20, right: 30, bottom: 12, left: 15 };
const data = [
  { name: 'A', b: 100, r: 1, g: 40, m: 97, n: -30, t: 0 },
  { name: 'B', b: 80, r: 2, g: 30, m: 41, n: 20, t: 1 },
  { name: 'C', b: 60, r: 3, g: null, m: 12, n: 55, t: 5 },
  { name: 'D', b: 90, r: 2, g: 20, m: 63, n: -10, t: 8 },
  { name: 'E', b: 70, r: 1, g: 10, m: 88, n: 5, t: 10 },
];
const base: ParityCase = {
  width: 600, height: 400, margin, data,
  xAxes: [{ dataKey: 'name' }], yAxes: [{}], lines: [{ dataKey: 'b' }],
};

export const LINE_CHART_CASES: Record<string, ParityCase> = {
  basic: base,
  noAxes: { ...base, xAxes: [], yAxes: [] },
  yDomain: { ...base, yAxes: [{ domain: [0, 200] }] },
  yDomainAuto: { ...base, yAxes: [{ domain: ['auto', 'auto'] }] },
  yDomainTooSmall: { ...base, yAxes: [{ domain: [0, 50] }] },
  dualAxis: {
    ...base,
    yAxes: [{ id: 'left' }, { id: 'right', orientation: 'right' }],
    lines: [{ dataKey: 'b', yAxisId: 'left' }, { dataKey: 'r', yAxisId: 'right' }],
  },
  twoLeftAxes: {
    ...base,
    yAxes: [{ id: 'l1' }, { id: 'l2', width: 40 }],
    lines: [{ dataKey: 'b', yAxisId: 'l1' }, { dataKey: 'r', yAxisId: 'l2' }],
  },
  nullGap: { ...base, lines: [{ dataKey: 'g' }] },
  nullConnected: { ...base, lines: [{ dataKey: 'g', connectNulls: true }] },
  nullWithOther: { ...base, lines: [{ dataKey: 'g' }, { dataKey: 'b' }] },
  max97: { ...base, lines: [{ dataKey: 'm' }] },
  negative: { ...base, lines: [{ dataKey: 'n' }] },
  axisIdB: { ...base, yAxes: [{ id: 'b', domain: [0, 300] }], lines: [{ dataKey: 'b', yAxisId: 'b' }] },
  hiddenAxes: { ...base, xAxes: [{ dataKey: 'name', hide: true }], yAxes: [{ hide: true, domain: [0, 200] }] },
  reversed: { ...base, yAxes: [{ reversed: true }] },
  numberX: { ...base, xAxes: [{ dataKey: 't', type: 'number' }] },
  emptyText: { ...base, data: base.data.map((d, i) => (i === 1 ? { ...d, b: '' } : d)) },
  textValue: { ...base, data: base.data.map((d, i) => (i === 1 ? { ...d, b: 'n/a' } : d)) },
  resized: { ...base, width: 450, height: 300 },
  newData: { ...base, data: data.map(d => ({ ...d, b: (d.b as number) * 3 })) },
  yAxisDataKey: { ...base, yAxes: [{ dataKey: 'g' }], lines: [{ dataKey: 'g' }, { dataKey: 'b' }] },
  ownDataReordered: { ...base, lines: [{ dataKey: 'b' }, { dataKey: 'r', data: [...data].reverse() }] },
  ownDataOnly: {
    ...base, data: [],
    lines: [{ dataKey: 'b', data: data.slice(0, 3) }, { dataKey: 'r', data }],
  },
  ownDataMixed: { ...base, lines: [{ dataKey: 'b' }, { dataKey: 'r', data: data.slice(1, 3) }] },
  ownDataTwoXAxes: {
    ...base, data: [],
    xAxes: [{ id: 'a', dataKey: 'name' }, { id: 'b', dataKey: 'name', orientation: 'top' }],
    lines: [{ dataKey: 'b', xAxisId: 'a', data: data.slice(0, 3) }, { dataKey: 'r', xAxisId: 'b', data }],
  },
  tooltipOnDefaultAxis: {
    ...base, data: [],
    xAxes: [{ id: 'b', dataKey: 'name', orientation: 'top' }, { dataKey: 'name' }],
    lines: [{ dataKey: 'r', xAxisId: 'b', data: data.slice(0, 3).reverse() }, { dataKey: 'b', data: data.slice(0, 3) }],
  },
  duplicateNames: { ...base, data: data.map((d, i) => ({ ...d, name: i === 3 ? 'A' : d.name })) },
  singleRow: { ...base, data: data.slice(0, 1) },
  topRightAxes: { ...base, xAxes: [{ dataKey: 'name', orientation: 'top' }], yAxes: [{ orientation: 'right' }] },
  axisLabel: { ...base, yAxes: [{ label: 'Value' }], xAxes: [{ dataKey: 'name', label: 'Name' }] },
  hiddenLine: { ...base, lines: [{ dataKey: 'r' }, { dataKey: 'b', hide: true }] },
};

/** Pointer positions, as a fraction of the plot width, used for the hover comparison. */
export const HOVER_FRACTIONS = [0.02, 0.2, 0.45, 0.55, 0.8, 0.97];
