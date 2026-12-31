/** Parts around the items: cursor, active and background bars, colors. See line-chart.cases.ts. */
export interface PartsParityCase {
  chart: 'bar' | 'line' | 'area' | 'composed' | 'scatter';
  layout?: 'horizontal' | 'vertical';
  width: number;
  height: number;
  data: Record<string, any>[];
  xAxis: Record<string, any>;
  yAxis: Record<string, any>;
  /** Children in drawing order, by their recharts names and inputs */
  parts: { is: 'Bar' | 'Line' | 'Area' | 'Scatter' | 'Tooltip'; [input: string]: any }[];
  /** Places of the mouse inside the plot area, as fractions of its size */
  hover: [number, number][];
}

const data = [
  { name: 'A', a: 40, b: 24, n: -30, s: 0.2, z: 0 }, { name: 'B', a: 30, b: 13, n: 18, s: 30, z: null },
  { name: 'C', a: 20, b: 58, n: -12, s: -0.1, z: 3 }, { name: 'D', a: 27, b: 39, n: 25, s: 12, z: 20 },
];
const TOOLTIP = { is: 'Tooltip' as const };
const a = { is: 'Bar' as const, dataKey: 'a', fill: '#8884d8' };
const b = { is: 'Bar' as const, dataKey: 'b', fill: '#82ca9d' };
const line = { is: 'Line' as const, dataKey: 'a', stroke: '#ff7300' };
const area = { is: 'Area' as const, dataKey: 'b', stroke: '#8884d8', fill: '#82ca9d' };
const base: PartsParityCase = {
  chart: 'bar', width: 500, height: 300, data, xAxis: { dataKey: 'name' }, yAxis: {}, parts: [TOOLTIP, a, b], hover: [[0.1, 0.45], [0.6, 0.9]],
};
const down = { layout: 'vertical' as const, xAxis: { type: 'number' }, yAxis: { dataKey: 'name', type: 'category' } };
const cursor = (value: any) => ({ ...TOOLTIP, cursor: value });
const looks = { stroke: 'red', strokeWidth: 2, strokeDasharray: '4 2', fill: 'gold', fillOpacity: 0.4 };

export const PARTS_CASES: Record<string, PartsParityCase> = {
  barCursor: base,
  barCursorInFront: { ...base, parts: [a, b, TOOLTIP] },
  barCursorBetween: { ...base, parts: [a, TOOLTIP, b] },
  barCursorDown: { ...base, ...down },
  barCursorOff: { ...base, parts: [cursor(false), a] },
  barCursorStyled: { ...base, parts: [cursor(looks), a] },
  lineCursor: { ...base, chart: 'line', parts: [TOOLTIP, line] },
  lineCursorDown: { ...base, ...down, chart: 'line', parts: [TOOLTIP, line] },
  lineCursorStyled: { ...base, chart: 'line', parts: [cursor(looks), line] },
  areaCursor: { ...base, chart: 'area', parts: [area, TOOLTIP] },
  composedCursor: { ...base, chart: 'composed', parts: [TOOLTIP, area, a, line] },
  scatterCursor: { ...base, chart: 'scatter', xAxis: { dataKey: 'a', type: 'number' }, yAxis: { dataKey: 'b', type: 'number' }, parts: [TOOLTIP, { is: 'Scatter', fill: '#8884d8' }], hover: [[0.676, 0.348]] },
  notShared: { ...base, parts: [{ ...TOOLTIP, shared: false }, a, b], hover: [[0.08, 0.9], [0.17, 0.95], [0.5, 0.01], [0.92, 0.9]] },
  notSharedDown: { ...base, ...down, parts: [{ ...TOOLTIP, shared: false }, a, b], hover: [[0.05, 0.08], [0.95, 0.3], [0.05, 0.92]] },
  notSharedStacked: { ...base, parts: [{ ...TOOLTIP, shared: false }, { ...a, stackId: 's' }, { ...b, stackId: 's' }], hover: [[0.12, 0.95], [0.12, 0.4]] },
  activeBar: { ...base, parts: [TOOLTIP, { ...a, activeBar: { fill: 'gold', stroke: 'red', strokeWidth: 2 } }, b] },
  barOutline: { ...base, parts: [TOOLTIP, { ...a, activeBar: { fill: 'gold', stroke: 'red' } }, { ...b, stroke: 'blue' }] },
  activeBarNotShared: { ...base, parts: [{ ...TOOLTIP, shared: false }, { ...a, activeBar: { fill: 'gold' } }, { ...b, activeBar: { fill: 'pink' } }], hover: [[0.08, 0.9], [0.17, 0.95]] },
  minPointSize: { ...base, parts: [{ ...a, dataKey: 's', minPointSize: 8 }, { ...b, dataKey: 'z', minPointSize: 5 }], hover: [] },
  minPointSizeDown: { ...base, ...down, parts: [{ ...a, dataKey: 's', minPointSize: 8 }, { ...b, dataKey: 'z', minPointSize: 5 }], hover: [] },
  minPointSizeFunction: { ...base, parts: [{ ...a, dataKey: 's', minPointSize: (value: any) => (value < 0 ? 20 : 6) }], hover: [] },
  background: { ...base, parts: [{ ...a, background: true }, b], hover: [] },
  backgroundStyled: { ...base, parts: [{ ...a, background: { fill: '#def', stroke: 'navy' } }], hover: [] },
  backgroundDown: { ...base, ...down, parts: [{ ...a, background: true }, b], hover: [] },
  rounded: { ...base, parts: [{ ...a, radius: 6 }, { ...b, radius: [10, 0, 4, 0] }], hover: [] },
  roundedNegative: { ...base, parts: [{ ...a, dataKey: 'n', radius: [10, 10, 0, 0] }], hover: [] },
  defaultColors: { ...base, chart: 'composed', parts: [{ is: 'Area', dataKey: 'b' }, a, { is: 'Line', dataKey: 'n' }], hover: [] },
  styledItems: { ...base, chart: 'composed', parts: [{ ...area, fillOpacity: 0.2, strokeWidth: 3 }, { ...a, stroke: 'navy', strokeWidth: 2 }, { ...line, strokeWidth: 4, strokeDasharray: '5 5' }], hover: [] },
};
