import { scaleBand, scaleLog } from 'd3-scale';

/** Axes and grids: scales, ticks that make room for their texts, and grid lines. See line-chart.cases.ts. */
export interface AxisParityCase {
  chart: 'line' | 'bar';
  layout?: 'horizontal' | 'vertical';
  width: number;
  height: number;
  data: Record<string, any>[];
  /** Inputs of the axes by their recharts names */
  xAxis: Record<string, any>;
  yAxis: Record<string, any>;
  grid?: Record<string, any>;
  dataKey?: string;
  /** CSS of the page, it changes how much room the texts need */
  css?: string;
}

/** Text sizes decide which ticks are left out, so both sides use the same font */
export const AXIS_CSS = 'body { font: 16px Arial, sans-serif; }';

const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const data = months.map((name, i) => ({
  name, short: name.slice(0, 1) + i, a: [40, 30, 20, 27, 18, 23, 34, 50, 12, 44, 29, 37][i],
  big: 10 ** (i % 6), v: [2, 5, 6, 11, 14, 18, 21, 30, 32, 41, 44, 60][i], t: Date.UTC(2024, i, 1),
}));
const places = ['Page One', 'Page Two', 'North America', 'South and Central America', 'Asia'].map((name, i) => ({ name, a: [40, 30, 20, 27, 18][i] }));
const base: AxisParityCase = {
  chart: 'line', width: 500, height: 300, data, xAxis: { dataKey: 'name' }, yAxis: {}, grid: {}, dataKey: 'a',
};
const x = (xAxis: Record<string, any>, more: Partial<AxisParityCase> = {}): AxisParityCase =>
  ({ ...base, ...more, xAxis: { dataKey: 'name', ...xAxis } });
const y = (yAxis: Record<string, any>, more: Partial<AxisParityCase> = {}): AxisParityCase => ({ ...base, ...more, yAxis });
const numeric = { dataKey: 'v', type: 'number' };
const down = { layout: 'vertical' as const, xAxis: { type: 'number' } };

export const AXIS_CASES: Record<string, AxisParityCase> = {
  crowded: base,
  crowdedBar: { ...base, chart: 'bar' },
  preserveStart: x({ interval: 'preserveStart' }),
  preserveStartEnd: x({ interval: 'preserveStartEnd' }),
  equidistant: x({ interval: 'equidistantPreserveStart' }),
  everyTick: x({ interval: 0 }),
  everyThird: x({ interval: 2 }),
  wideGap: x({ minTickGap: 60 }),
  narrowChart: x({}, { width: 230 }),
  wideChart: x({}, { width: 1100 }),
  reversed: x({ reversed: true }),
  reversedStart: x({ reversed: true, interval: 'preserveStart' }),
  formatted: x({ tickFormatter: (value: string) => value.slice(0, 3) }),
  formattedLong: x({ tickFormatter: (value: string, index: number) => `${index}: ${value} 2024` }),
  unit: x({ dataKey: 'short', unit: ' of the year' }),
  angled: x({ angle: -45 }),
  topAxis: x({ orientation: 'top' }),
  ownTicks: x({ ticks: ['January', 'June', 'December'] }),
  numberTicks: x({ ...numeric, ticks: [0, 15, 33, 60] }),
  numberMany: x({ ...numeric, tickCount: 20 }),
  numberDomain: x({ ...numeric, domain: ['dataMin', 'dataMax'] }),
  mirroredX: x({ mirror: true }),
  mirroredTop: x({ mirror: true, orientation: 'top' }),
  mirroredY: y({ mirror: true }),
  mirroredRight: y({ mirror: true, orientation: 'right' }),
  rightY: y({ orientation: 'right' }),
  spacedX: x({ tickSize: 12, tickMargin: 8 }),
  spacedY: y({ tickSize: 12, tickMargin: 8 }),
  withoutTicks: x({ tick: false }),
  twoWordNames: { ...base, ...down, chart: 'bar', data: places, yAxis: { dataKey: 'name', type: 'category' } },
  twoWordNamesRight: { ...base, ...down, chart: 'bar', data: places, yAxis: { dataKey: 'name', type: 'category', orientation: 'right' } },
  twoWordNamesWide: { ...base, ...down, chart: 'bar', data: places, yAxis: { dataKey: 'name', type: 'category', width: 120 } },
  twoWordNamesSmall: { ...base, ...down, chart: 'bar', data: places, yAxis: { dataKey: 'name', type: 'category' }, css: 'body { font: 12px Arial; }' },
  twoWordNamesX: x({}, { data: places, width: 170 }),
  unitWithSpace: y({ unit: ' kilometres' }),
  noAxisWidth: y({ width: 0 }),
  cssLineHeight: { ...base, ...down, chart: 'bar', height: 335, yAxis: { dataKey: 'name', type: 'category' }, css: 'body { line-height: 1.5; }' },
  cssLineHeightY: y({ tickCount: 11, domain: [0, 100], interval: 'preserveStart' }, { css: 'body { line-height: 1.5; }' }),
  cssLetterSpacing: x({}, { css: 'body { letter-spacing: 2px; }' }),
  cssSmallText: x({}, { css: 'svg text { font-size: 10px; }' }),
  cssLargeText: x({}, { css: 'svg text { font-size: 22px; letter-spacing: 1px; }' }),
  timeY: y({ scale: 'time', domain: ['dataMin', 'dataMax'], tickFormatter: (value: Date) => String(value.getUTCFullYear()) }, { dataKey: 't', data: data.map((row, i) => ({ ...row, t: Date.UTC(1980 + 3 * i, 5, 1) })) }),
  scaleFunctionBand: x({ scale: scaleBand().padding(0.3) }, { chart: 'bar' }),
  scaleFunctionLog: y({ scale: scaleLog(), domain: [1, 100000] }, { dataKey: 'big' }),
  logFromZero: y({ scale: 'log', domain: [0, 100000] }, { dataKey: 'big' }),
  noTickCountX: x({ ...numeric, tickCount: 0 }),
  hiddenX: x({ hide: true }),
  yMany: y({ tickCount: 30 }),
  yInterval: y({ tickCount: 9, interval: 1 }),
  domainEnds: y({ domain: [(min: number) => min - 3, (max: number) => max + 7] }),
  domainEndCuts: y({ domain: [0, (max: number) => max - 20] }),
  domainEndOverflow: y({ domain: [0, (max: number) => max - 20], allowDataOverflow: true }),
  domainEndAuto: y({ domain: ['auto', (max: number) => max + 7] }),
  domainWhole: y({ domain: ([min, max]: number[]) => [min - 10, max + 10] }),
  domainWholeOverflow: y({ domain: ([min, max]: number[]) => [min + 5, max - 5], allowDataOverflow: true }),
  yFixed: y({ domain: [0, 47], tickCount: 6 }),
  yOwnTicks: y({ ticks: [0, 10, 45] }),
  yFormatted: y({ tickFormatter: (value: number) => `${value}k` }),
  yHidden: y({ hide: true }),
  log: y({ scale: 'log', domain: [1, 100000] }, { dataKey: 'big' }),
  logAuto: y({ scale: 'log', domain: ['auto', 'auto'] }, { dataKey: 'big' }),
  sqrt: y({ scale: 'sqrt' }),
  sqrtBar: y({ scale: 'sqrt' }, { chart: 'bar' }),
  pow: y({ scale: 'pow' }),
  linear: y({ scale: 'linear' }),
  symlog: y({ scale: 'symlog' }, { dataKey: 'big' }),
  time: x({ dataKey: 't', type: 'number', scale: 'time', domain: ['dataMin', 'dataMax'], tickFormatter: (value: number) => new Date(value).toISOString().slice(5, 10) }),
  utc: x({ dataKey: 't', type: 'number', scale: 'utc', domain: ['auto', 'auto'], tickFormatter: (value: number) => new Date(value).toISOString().slice(5, 10) }),
  sqrtX: x({ ...numeric, scale: 'sqrt' }),
  pointLine: x({ scale: 'point' }),
  vertical: { ...base, ...down, chart: 'bar', yAxis: { dataKey: 'name', type: 'category' } },
  verticalFlat: { ...base, ...down, chart: 'bar', height: 160, yAxis: { dataKey: 'name', type: 'category' } },
  verticalLog: { ...base, chart: 'bar', layout: 'vertical', dataKey: 'big', xAxis: { type: 'number', scale: 'log', domain: [1, 100000] }, yAxis: { dataKey: 'name', type: 'category' } },
  gridOnlyHorizontal: { ...base, grid: { vertical: false } },
  gridSync: { ...base, chart: 'bar', grid: { syncWithTicks: true } },
  noDataKeyNumberX: { ...base, xAxis: { type: 'number' } },
  noDataKeyX: { ...base, xAxis: {} },
};
